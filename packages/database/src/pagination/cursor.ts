/**
 * Keyset (cursor) pagination shared by every growing list: newest first,
 * ordered by `(timestamp, id)` descending, where the timestamp is the list's
 * own (`created_at`, or `updated_at` for the most recently active first). The cursor is opaque to clients:
 * base64url JSON of the last row's key. Server only.
 *
 * @example
 * ```ts
 * const rows = await db
 * 	.select({ ...columns, cursorAt: cursorTimestamp(documents.createdAt) })
 * 	.from(documents)
 * 	.where(and(eq(documents.workspaceId, workspaceId), query.cursor ? afterCursor(documents.createdAt, documents.id, query.cursor) : undefined))
 * 	.orderBy(desc(documents.createdAt), desc(documents.id))
 * 	.limit(query.limit + 1);
 * return toPage(rows, query.limit);
 * ```
 *
 * @module
 */

import { type Column, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';

/** Items per page when the request sets no `limit`. */
export const DEFAULT_PAGE_LIMIT = 20;

/** The largest `limit` a request may ask for. */
export const MAX_PAGE_LIMIT = 100;

/** A PostgreSQL `timestamptz` as text, e.g. `2026-11-26 04:51:33.123456+00`; keeps the microseconds a `Date` would drop. */
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:?\d{2})?)$/;

/** The decoded cursor: the key of the last row of the previous page. */
export const pageCursorSchema = z.object({ at: z.string().regex(TIMESTAMP_PATTERN), id: z.uuid() });

/** The key of the last row of a page. */
export type PageCursor = z.infer<typeof pageCursorSchema>;

/** Encodes a cursor as an opaque base64url string. */
export function encodeCursor(cursor: PageCursor): string {
	return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

/** Decodes an opaque cursor; `null` when it is malformed. */
export function decodeCursor(value: string): PageCursor | null {
	try {
		const parsed = pageCursorSchema.safeParse(JSON.parse(Buffer.from(value, 'base64url').toString('utf8')));
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}

/**
 * The `cursor` and `limit` search params, with the cursor already decoded.
 * Extend it with the list's own filters (e.g. `q`).
 */
export const pageQuerySchema = z.object({
	cursor: z
		.string()
		.transform((value, context) => {
			const cursor = decodeCursor(value);
			if (cursor) return cursor;
			context.issues.push({ code: 'custom', input: value, message: 'Invalid cursor.' });
			return z.NEVER;
		})
		.optional(),
	limit: z.coerce.number().int().min(1).max(MAX_PAGE_LIMIT).default(DEFAULT_PAGE_LIMIT),
});

/** The parsed `cursor` and `limit` of a request. */
export type PageQuery = z.output<typeof pageQuerySchema>;

/** One page of a list. */
export interface Page<T> {
	readonly items: readonly T[];
	/** The cursor of the next page; `null` on the last page. */
	readonly nextCursor: string | null;
}

/** Selects a `timestamptz` column as text, so the cursor keeps its microseconds. */
export function cursorTimestamp(column: Column): SQL<string> {
	return sql<string>`${column}::text`;
}

/** The rows after the cursor in `(at, id)` descending order; `at` is the list's ordering timestamp. */
export function afterCursor(at: Column, id: Column, cursor: PageCursor): SQL {
	return sql`(${at}, ${id}) < (${cursor.at}::timestamptz, ${cursor.id}::uuid)`;
}

/**
 * Builds the page from rows queried with `limit + 1`: the extra row only
 * tells whether a next page exists. Each row carries its `id` and its
 * `cursorAt` (from {@link cursorTimestamp}), which is left out of the items.
 */
export function toPage<T extends { readonly cursorAt: string; readonly id: string }>(rows: readonly T[], limit: number): Page<Omit<T, 'cursorAt'>> {
	const items = rows.slice(0, limit).map(({ cursorAt: _, ...item }) => item);
	const last = rows[limit - 1];
	return { items, nextCursor: rows.length > limit && last ? encodeCursor({ at: last.cursorAt, id: last.id }) : null };
}

/** Escapes the `LIKE` wildcards (`%`, `_`) and the escape character, so a list's search text (`q`) matches literally. */
export function escapeLike(value: string): string {
	return value.replace(/[\\%_]/g, character => `\\${character}`);
}
