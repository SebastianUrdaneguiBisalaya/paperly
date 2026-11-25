/**
 * Column helpers shared by Paperly's own tables.
 *
 * @module
 */

import { customType, timestamp, uuid } from 'drizzle-orm/pg-core';

/** A random UUID primary key. */
export const id = () => uuid('id').primaryKey().defaultRandom();

/** `created_at`, set by the database on insert. */
export const createdAt = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull();

/** `updated_at`, refreshed by Drizzle on every update. */
export const updatedAt = () =>
	timestamp('updated_at', { withTimezone: true })
		.defaultNow()
		.$onUpdate(() => new Date())
		.notNull();

/** A PostgreSQL `tsvector` (full-text search document). Drizzle has no built-in column for it. */
export const tsvector = customType<{ data: string }>({ dataType: () => 'tsvector' });
