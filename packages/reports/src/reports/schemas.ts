/**
 * Zod schemas of the report routes.
 *
 * @module
 */

import { z } from 'zod';

/** Body of creating a report: its title is also the topic the model writes about. */
export const createReportBodySchema = z.object({ title: z.string().trim().min(1).max(300) });

/** Body of creating a report. */
export type CreateReportBody = z.output<typeof createReportBodySchema>;
