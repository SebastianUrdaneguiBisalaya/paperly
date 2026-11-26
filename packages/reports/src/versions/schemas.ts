/**
 * Zod schemas of the report version routes.
 *
 * @module
 */

import { operationsSchema } from '@paperly/report-blocks';
import { z } from 'zod';

/** `[workspaceId]/reports/[reportId]` route segments. Malformed ids are answered with 404. */
export const reportParamsSchema = z.object({ reportId: z.string(), workspaceId: z.string() });

/** `[workspaceId]/reports/[reportId]/versions/[versionId]` route segments. Malformed ids are answered with 404. */
export const versionParamsSchema = reportParamsSchema.extend({ versionId: z.string() });

/** Body of committing a change: the operations and the version number they were made on. */
export const commitBodySchema = z.object({
	/** The version the client edited (the editor's `baseVersion`). */
	baseVersion: z.int().positive(),
	operations: operationsSchema,
});

/** Body of committing a change. */
export type CommitBody = z.output<typeof commitBodySchema>;
