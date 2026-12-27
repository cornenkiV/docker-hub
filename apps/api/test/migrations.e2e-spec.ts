import { BADGES, ROLES, VISIBILITIES } from '@docker-hub/contracts';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Database, databaseSchema } from '../src/database/database.js';
import { runMigrations } from '../src/database/migrate.js';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db: Database = drizzle({ client: pool, schema: databaseSchema });

async function appliedMigrationCount(): Promise<number> {
  const { rows } = await db.execute<{ count: number }>(
    sql`select count(*)::int as count from drizzle.__drizzle_migrations`,
  );
  return rows[0]?.count ?? 0;
}

describe('Database migrations (e2e)', () => {
  beforeAll(async () => {
    await db.execute(sql`drop schema if exists drizzle cascade`);
    await db.execute(sql`drop schema if exists public cascade`);
    await db.execute(sql`create schema public`);
    await runMigrations(db);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('creates a table for every class in the domain model', async () => {
    const { rows } = await db.execute<{ name: string }>(
      sql`select table_name as name from information_schema.tables where table_schema = 'public'`,
    );

    expect(rows.map((table) => table.name).sort()).toEqual([
      'repositories',
      'stars',
      'tags',
      'users',
    ]);
  });

  it.each<[string, string[]]>([
    [
      'users',
      [
        'id',
        'username',
        'email',
        'password_hash',
        'first_name',
        'last_name',
        'role',
        'badge',
        'must_change_password',
        'created_at',
      ],
    ],
    [
      'repositories',
      [
        'id',
        'owner_id',
        'name',
        'description',
        'visibility',
        'is_official',
        'pull_count',
        'star_count',
        'created_at',
        'updated_at',
      ],
    ],
    ['tags', ['id', 'repository_id', 'name', 'digest', 'size_bytes', 'pushed_at']],
    ['stars', ['user_id', 'repository_id', 'starred_at']],
  ])('creates the %s columns from the domain model', async (table, expected) => {
    const { rows } = await db.execute<{ name: string }>(
      sql`select column_name as name from information_schema.columns where table_schema = 'public' and table_name = ${table}`,
    );

    expect(rows.map((column) => column.name).sort()).toEqual([...expected].sort());
  });

  it.each<[string, readonly string[]]>([
    ['role', ROLES],
    ['badge', BADGES],
    ['visibility', VISIBILITIES],
  ])('creates the %s enum with the shared values', async (name, expected) => {
    const { rows } = await db.execute<{ value: string }>(
      sql`select e.enumlabel as value from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = ${name} order by e.enumsortorder`,
    );

    expect(rows.map((row) => row.value)).toEqual([...expected]);
  });

  it('does nothing when the database is already up to date', async () => {
    const before = await appliedMigrationCount();

    await runMigrations(db);

    expect(before).toBeGreaterThan(0);
    expect(await appliedMigrationCount()).toBe(before);
  });
});
