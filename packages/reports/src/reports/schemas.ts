/**
 * Zod schemas of the report routes.
 *
 * @module
 */

import { z } from 'zod';

/** Body of creating a report: its title is also the topic the model writes about. */
export const createReportBodySchema = z.object({
	/** A conversation of the workspace whose messages and citations the report is written from; omit for none. */
	conversationId: z.string().optional(),
	title: z.string().trim().min(1).max(300),
});

/** Body of creating a report. */
export type CreateReportBody = z.output<typeof createReportBodySchema>;
