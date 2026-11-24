/**
 * `@paperly/database`: the PostgreSQL connection and the Drizzle client.
 *
 * @example
 * ```ts
 * import { db } from '@paperly/database';
 * import { user } from '@paperly/database/schema';
 *
 * const users = await db.select().from(user);
 * ```
 *
 * @packageDocumentation
 */

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from './env';
import * as schema from './schema';

/** The shared PostgreSQL connection pool. */
export const pool = new Pool({ connectionString: env.DATABASE_URL });

/** The Drizzle client, typed with every table of the schema. */
export const db = drizzle({ client: pool, schema });

/** The type of the Drizzle client. */
export type Database = typeof db;
