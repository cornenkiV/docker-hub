import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as relations from './relations.js';
import * as schema from './schema.js';

export const databaseSchema = { ...schema, ...relations };

export type Database = NodePgDatabase<typeof databaseSchema>;
