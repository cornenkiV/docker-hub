import { BADGES, ROLES, VISIBILITIES } from '@docker-hub/contracts';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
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

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Repository = typeof repositories.$inferSelect;
export type NewRepository = typeof repositories.$inferInsert;
