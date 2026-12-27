import { randomBytes } from 'node:crypto';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq, sql } from 'drizzle-orm';
import { PasswordService } from '../common/password/password.service.js';
import { AppConfigService } from '../config/app-config.service.js';
import { DATABASE } from '../database/database.constants.js';
import type { Database } from '../database/database.js';
import { users } from '../database/schema.js';

export const SUPERADMIN_USERNAME = 'superadmin';
export const SUPERADMIN_EMAIL = 'superadmin@docker-hub.local';

async function writePasswordFile(file: string, password: string): Promise<void> {
  const tmpFile = `${file}.tmp`;

  await mkdir(dirname(file), { recursive: true });
  await writeFile(tmpFile, `${password}\n`, { mode: 0o600 });
  await rename(tmpFile, file);
}

@Injectable()
export class SuperadminSetupService {
  private readonly logger = new Logger('Setup');

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly passwords: PasswordService,
    private readonly config: AppConfigService,
  ) {}

  async ensureSuperadmin(): Promise<boolean> {
    if (await this.superadminExists()) {
      this.logger.log('Superadmin already exists');
      return false;
    }

    const password = randomBytes(24).toString('base64url');
    const passwordHash = await this.passwords.hash(password);
    const file = resolve(this.config.superadminPasswordFile);

    const created = await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(users)
        .values({
          username: SUPERADMIN_USERNAME,
          email: SUPERADMIN_EMAIL,
          passwordHash,
          role: 'SUPERADMIN',
          mustChangePassword: true,
        })
        .onConflictDoNothing({ target: users.role, where: sql`${users.role} = 'SUPERADMIN'` })
        .returning({ id: users.id });

      if (!row) {
        return false;
      }

      await writePasswordFile(file, password);
      return true;
    });

    if (created) {
      this.logger.log(`Superadmin "${SUPERADMIN_USERNAME}" created, password written to ${file}`);
    } else {
      this.logger.log('Superadmin already exists');
    }

    return created;
  }

  private async superadminExists(): Promise<boolean> {
    const [row] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'SUPERADMIN'))
      .limit(1);

    return row !== undefined;
  }
}
