/**
 * Zod schema of the documents a question or a report is about. Exported on
 * its own (`@paperly/documents/scope`) so schemas use it without the database.
 *
 * @module
 */

import { z } from 'zod';

/** Most documents a question or a report can be about at once. */
export const MAX_SCOPE_DOCUMENTS = 50;

/**
 * The documents a question or a report is about (the open tabs): at least
 * one, without repeats, in the order given.
 */
export const documentScopeSchema = z
	.array(z.uuid())
	.min(1)
	.max(MAX_SCOPE_DOCUMENTS)
	.transform(ids => [...new Set(ids)]);

/** The parsed document ids of a scope. */
export type DocumentScopeInput = z.output<typeof documentScopeSchema>;
