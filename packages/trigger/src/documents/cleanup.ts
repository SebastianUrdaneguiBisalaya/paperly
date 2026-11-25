/**
 * `cleanup`: deletes the S3 objects of a removed document, or of a whole
 * removed workspace, by prefix. Database rows are deleted by the caller
 * (cascades); this task only touches S3.
 *
 * @module
 */

import { documentPrefix, workspacePrefix } from '@paperly/storage';
import { schemaTask } from '@trigger.dev/sdk';
import { z } from 'zod';
import { CLEANUP_MACHINE, CLEANUP_MAX_DURATION, cleanupConcurrency } from '../limits';
import { getStorage, orThrow } from '../shared/services';

/** Payload of `cleanup`: the workspace, plus the document when only that document was removed. */
export const cleanupPayloadSchema = z.object({ documentId: z.uuid().optional(), workspaceId: z.uuid() });

/** Safe to retry: S3 deletes are idempotent. */
export const cleanup = schemaTask({
	concurrency: cleanupConcurrency,
	id: 'cleanup',
	machine: CLEANUP_MACHINE,
	maxDuration: CLEANUP_MAX_DURATION,
	run: async ({ documentId, workspaceId }) => {
		const prefix = orThrow(documentId ? documentPrefix({ documentId, workspaceId }) : workspacePrefix({ workspaceId }));
		const report = orThrow(await getStorage().deleteByPrefix(prefix));
		if (report.failed.length > 0) throw new Error(`Could not delete ${report.failed.length} objects under ${prefix}.`);
		return { deleted: report.deleted.length, prefix };
	},
	schema: cleanupPayloadSchema,
});
