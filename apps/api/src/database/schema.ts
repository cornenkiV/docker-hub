import { BADGES, ROLES, VISIBILITIES } from '@docker-hub/contracts';
import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const roleEnum = pgEnum('role', ROLES);
export const badgeEnum = pgEnum('badge', BADGES);
export const visibilityEnum = pgEnum('visibility', VISIBILITIES);

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    username: varchar('username', { length: 64 }).notNull().unique(),
    email: varchar('email', { length: 254 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    firstName: varchar('first_name', { length: 100 }),
    lastName: varchar('last_name', { length: 100 }),
    role: roleEnum('role').notNull().default('USER'),
    badge: badgeEnum('badge').notNull().default('NONE'),
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('users_email_unique').on(sql`lower(${t.email})`),
    uniqueIndex('users_single_superadmin')
      .on(t.role)
      .where(sql`${t.role} = 'SUPERADMIN'`),
    check('users_username_format', sql`${t.username} ~ '^[a-z0-9._-]+$'`),
  ],
);

export const repositories = pgTable(
  'repositories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 190 }).notNull(),
    description: varchar('description', { length: 100 }).notNull().default(''),
    visibility: visibilityEnum('visibility').notNull(),
    isOfficial: boolean('is_official').notNull().default(false),
    pullCount: integer('pull_count').notNull().default(0),
    starCount: integer('star_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('repositories_official_name_unique')
      .on(t.name)
      .where(sql`${t.isOfficial} = true`),
    uniqueIndex('repositories_owner_name_unique')
      .on(t.ownerId, t.name)
      .where(sql`${t.isOfficial} = false`),
    check('repositories_name_format', sql`${t.name} ~ '^[a-z0-9._-]+$'`),
    check('repositories_pull_count_non_negative', sql`${t.pullCount} >= 0`),
    check('repositories_star_count_non_negative', sql`${t.starCount} >= 0`),
  ],
);

export const tags = pgTable(
  'tags',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    repositoryId: uuid('repository_id')
      .notNull()
      .references(() => repositories.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 128 }).notNull(),
    digest: varchar('digest', { length: 255 }).notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    pushedAt: timestamp('pushed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique('tags_repository_name_unique').on(t.repositoryId, t.name),
    check('tags_name_format', sql`${t.name} ~ '^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$'`),
    check('tags_size_bytes_non_negative', sql`${t.sizeBytes} >= 0`),
  ],
);

export const stars = pgTable(
  'stars',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    repositoryId: uuid('repository_id')
      .notNull()
      .references(() => repositories.id, { onDelete: 'cascade' }),
    starredAt: timestamp('starred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: 'stars_pkey', columns: [t.userId, t.repositoryId] }),
    index('stars_repository_id_idx').on(t.repositoryId),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Repository = typeof repositories.$inferSelect;
export type NewRepository = typeof repositories.$inferInsert;
export type Tag = typeof tags.$inferSelect;
export type NewTag = typeof tags.$inferInsert;
export type Star = typeof stars.$inferSelect;
export type NewStar = typeof stars.$inferInsert;
