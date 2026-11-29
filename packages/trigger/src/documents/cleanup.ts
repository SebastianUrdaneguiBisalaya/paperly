/**
 * `cleanup`: deletes the S3 objects of a removed document, or of a whole
 * removed workspace, by prefix: its files and the images selected in its
 * viewer, which live under their own root. Database rows are deleted by the
 * caller (cascades); this task only touches S3.
 *
 * @module
 */

import { documentPrefix, selectionImagePrefix, workspacePrefix, workspaceSelectionsPrefix } from '@paperly/storage';
import { schemaTask } from '@trigger.dev/sdk';
import { cleanupPayloadSchema } from '../contracts';
import { CLEANUP_MACHINE, CLEANUP_MAX_DURATION, cleanupConcurrency } from '../limits';
import { getStorage, orThrow } from '../shared/services';

/** Safe to retry: S3 deletes are idempotent. */
export const cleanup = schemaTask({
	concurrency: cleanupConcurrency,
	id: 'cleanup',
	machine: CLEANUP_MACHINE,
	maxDuration: CLEANUP_MAX_DURATION,
	run: async ({ documentId, workspaceId }) => {
		const prefixes = documentId
			? [orThrow(documentPrefix({ documentId, workspaceId })), orThrow(selectionImagePrefix({ documentId, workspaceId }))]
			: [orThrow(workspacePrefix({ workspaceId })), orThrow(workspaceSelectionsPrefix({ workspaceId }))];
		let deleted = 0;
		for (const prefix of prefixes) {
			const report = orThrow(await getStorage().deleteByPrefix(prefix));
			if (report.failed.length > 0) throw new Error(`Could not delete ${report.failed.length} objects under ${prefix}.`);
			deleted += report.deleted.length;
		}
		return { deleted, prefixes };
	},
	schema: cleanupPayloadSchema,
});
