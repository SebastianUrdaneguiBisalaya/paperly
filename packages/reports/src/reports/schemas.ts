/**
 * Zod schemas of the report routes.
 *
 * @module
 */

import { pageQuerySchema } from '@paperly/database/pagination';
import { documentScopeSchema } from '@paperly/documents/scope';
import { z } from 'zod';

/** The longest report title. */
export const MAX_REPORT_TITLE_LENGTH = 300;

/** Body of creating a report: its title is also the topic the model writes about, from the documents given (the open tabs). */
export const createReportBodySchema = z.object({
	/** A conversation of the workspace whose messages and citations the report is written from; omit for none. */
	conversationId: z.string().optional(),
	documentIds: documentScopeSchema,
	title: z.string().trim().min(1).max(MAX_REPORT_TITLE_LENGTH),
});

/** Body of creating a report. */
export type CreateReportBody = z.output<typeof createReportBodySchema>;

/** The longest title filter accepted. */
export const MAX_REPORT_QUERY_LENGTH = 200;

/** `GET [workspaceId]/reports` search params: the page and an optional case-insensitive title filter `q`. */
export const listReportsQuerySchema = pageQuerySchema.extend({
	q: z
		.string()
		.trim()
		.max(MAX_REPORT_QUERY_LENGTH)
		.transform(value => value || undefined)
		.optional(),
});

/** The parsed search params of the reports list. */
export type ListReportsQuery = z.output<typeof listReportsQuerySchema>;

/** Body of renaming a report. */
export const renameReportBodySchema = z.object({ title: z.string().trim().min(1).max(MAX_REPORT_TITLE_LENGTH) });

/** Body of renaming a report. */
export type RenameReportBody = z.output<typeof renameReportBodySchema>;
