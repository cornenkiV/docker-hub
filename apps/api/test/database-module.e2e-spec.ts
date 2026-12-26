import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import { describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { DATABASE, DATABASE_POOL } from '../src/database/database.constants.js';
import type { Database } from '../src/database/database.js';

async function createApp(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

describe('DatabaseModule (e2e)', () => {
  it('runs queries against the database from DATABASE_URL', async () => {
    const app = await createApp();

    try {
      const db = app.get<Database>(DATABASE);
      const result = await db.execute<{ name: string }>(sql`select current_database() as name`);
      const expected = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);

      expect(result.rows[0]?.name).toBe(expected);
    } finally {
      await app.close();
    }
  });

  it('closes the connection pool when the app shuts down', async () => {
    const app = await createApp();
    const pool = app.get<Pool>(DATABASE_POOL);

    await app.close();

    expect(pool.ended).toBe(true);
  });
});
