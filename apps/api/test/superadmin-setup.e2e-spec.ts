import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PasswordService } from '../src/common/password/password.service.js';
import { AppConfigService } from '../src/config/app-config.service.js';
import { DATABASE } from '../src/database/database.constants.js';
import type { Database } from '../src/database/database.js';
import { runMigrations } from '../src/database/migrate.js';
import { users } from '../src/database/schema.js';
import {
  SUPERADMIN_EMAIL,
  SUPERADMIN_USERNAME,
  SuperadminSetupService,
} from '../src/setup/superadmin-setup.service.js';

describe('Superadmin setup (e2e)', () => {
  let app: INestApplication;
  let db: Database;
  let setup: SuperadminSetupService;
  let passwordFile: string;

  async function superadmins() {
    return db.select().from(users).where(eq(users.role, 'SUPERADMIN'));
  }

  async function passwordFileExists(): Promise<boolean> {
    return stat(passwordFile).then(
      () => true,
      () => false,
    );
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();

    db = app.get<Database>(DATABASE);
    setup = app.get(SuperadminSetupService);
    passwordFile = resolve(app.get(AppConfigService).superadminPasswordFile);

    await runMigrations(db);
  });

  beforeEach(async () => {
    await db.execute(sql`truncate table users cascade`);
    await rm(passwordFile, { recursive: true, force: true });
    await rm(`${passwordFile}.tmp`, { force: true });
  });

  afterAll(async () => {
    await rm(passwordFile, { recursive: true, force: true });
    await rm(`${passwordFile}.tmp`, { force: true });
    await app.close();
  });

  it('creates the superadmin and writes its password to the file on the first start', async () => {
    await expect(setup.ensureSuperadmin()).resolves.toBe(true);

    const created = await superadmins();
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      username: SUPERADMIN_USERNAME,
      email: SUPERADMIN_EMAIL,
      role: 'SUPERADMIN',
      mustChangePassword: true,
    });

    const password = (await readFile(passwordFile, 'utf8')).trim();
    const { passwordHash } = created[0]!;

    expect(password.length).toBeGreaterThanOrEqual(32);
    expect(passwordHash).toMatch(/^\$argon2id\$/);
    expect(passwordHash).not.toContain(password);
    await expect(app.get(PasswordService).verify(passwordHash, password)).resolves.toBe(true);
  });

  it('changes neither the superadmin nor the file on a later start', async () => {
    await setup.ensureSuperadmin();
    const [before] = await superadmins();
    const contentBefore = await readFile(passwordFile, 'utf8');
    const modifiedBefore = (await stat(passwordFile)).mtimeMs;

    await expect(setup.ensureSuperadmin()).resolves.toBe(false);

    expect(await superadmins()).toEqual([before]);
    expect(await readFile(passwordFile, 'utf8')).toBe(contentBefore);
    expect((await stat(passwordFile)).mtimeMs).toBe(modifiedBefore);
  });

  it('does not write a new file when the superadmin exists but the file is gone', async () => {
    await setup.ensureSuperadmin();
    const [before] = await superadmins();
    await rm(passwordFile);

    await expect(setup.ensureSuperadmin()).resolves.toBe(false);

    expect(await superadmins()).toEqual([before]);
    expect(await passwordFileExists()).toBe(false);
  });

  it('does not keep the superadmin when the password file cannot be written', async () => {
    await mkdir(passwordFile, { recursive: true });

    await expect(setup.ensureSuperadmin()).rejects.toThrow();

    expect(await superadmins()).toEqual([]);
  });
});
