/**
 * Zod schemas of the documents list.
 *
 * @module
 */

import { pageQuerySchema } from '@paperly/database/pagination';
import { z } from 'zod';

/** The longest name filter accepted. */
export const MAX_DOCUMENT_QUERY_LENGTH = 200;

/** `GET [workspaceId]/documents` search params: the page and an optional case-insensitive name filter `q`. */
export const listDocumentsQuerySchema = pageQuerySchema.extend({
	q: z
		.string()
		.trim()
		.max(MAX_DOCUMENT_QUERY_LENGTH)
		.transform(value => value || undefined)
		.optional(),
});

/** The parsed search params of the documents list. */
export type ListDocumentsQuery = z.output<typeof listDocumentsQuerySchema>;
