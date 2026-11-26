/**
 * Zod schemas of the revision routes.
 *
 * @module
 */

import { z } from 'zod';
import { reportParamsSchema } from '../versions/schemas';

/** Longest instruction accepted. */
export const MAX_INSTRUCTION_CHARS = 2000;

/** Most selected blocks sent with an instruction. */
export const MAX_SELECTED_BLOCKS = 100;

/** `[workspaceId]/reports/[reportId]/revisions/[revisionId]` route segments. Malformed ids are answered with 404. */
export const revisionParamsSchema = reportParamsSchema.extend({ revisionId: z.string() });

/** Body of asking the AI for a change. */
export const requestRevisionBodySchema = z.object({
	/** The version the user sees; the AI changes it. */
	baseVersion: z.int().positive(),
	instruction: z.string().trim().min(1).max(MAX_INSTRUCTION_CHARS),
	/** The ids of the blocks selected in the editor; omitted or empty for none. */
	selection: z.array(z.string().min(1)).max(MAX_SELECTED_BLOCKS).default([]),
});

/** Body of asking the AI for a change. */
export type RequestRevisionBody = z.output<typeof requestRevisionBodySchema>;
