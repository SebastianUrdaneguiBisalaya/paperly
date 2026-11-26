/**
 * The page of a paginated list, as `@paperly/database/pagination` sends it.
 *
 * @module
 */

import { z } from 'zod';

/**
 * The schema of one page of `item`s.
 *
 * @param item - The schema of an item.
 */
export function pageSchema<TItem extends z.ZodType>(item: TItem) {
	return z
		.object({
			items: z.array(item).readonly(),
			/** The cursor of the next page; `null` on the last page. */
			nextCursor: z.string().nullable(),
			/** Items of the whole list with the same filters. */
			total: z.number(),
		})
		.readonly();
}

/** One page of a list. */
export interface Page<T> {
	readonly items: readonly T[];
	readonly nextCursor: string | null;
	readonly total: number;
}

/** The search params of a page: `cursor` only when there is one. */
export function pageParams(cursor: string | null, params: Readonly<Record<string, string>> = {}): string {
	const search = new URLSearchParams(params);
	if (cursor !== null) search.set('cursor', cursor);
	const query = search.toString();
	return query ? `?${query}` : '';
}
