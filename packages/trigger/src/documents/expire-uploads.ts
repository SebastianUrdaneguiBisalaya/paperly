/**
 * `expire-uploads`: hourly task that deletes abandoned uploads, documents still
 * `uploading` after `ABANDONED_UPLOAD_AFTER_MS`, with any object that reached S3.
 * They no longer count toward the plan and cannot be confirmed; this task only
 * removes the leftovers.
 *
 * @module
 */

import { ABANDONED_UPLOAD_AFTER_MS } from '@paperly/database/schema';
import { documentPrefix } from '@paperly/storage';
import { logger, schedules } from '@trigger.dev/sdk';
import { getStorage, orThrow } from '../shared/services';
import { abandonedUploads, deleteAbandonedUpload } from './repository';

/** Most abandoned uploads deleted per run; the rest wait for the next run. */
const MAX_PER_RUN = 500;

/** Runs every hour. Safe to re-run: S3 deletes are idempotent and rows are deleted only while `uploading`. */
export const expireUploads = schedules.task({
	cron: '0 * * * *',
	id: 'expire-uploads',
	maxDuration: 600,
	run: async payload => {
		const before = new Date(payload.timestamp.getTime() - ABANDONED_UPLOAD_AFTER_MS);
		const uploads = await abandonedUploads(before, MAX_PER_RUN);
		const storage = getStorage();
		for (const upload of uploads) {
			const prefix = orThrow(documentPrefix({ documentId: upload.id, workspaceId: upload.workspaceId }));
			const report = orThrow(await storage.deleteByPrefix(prefix));
			if (report.failed.length > 0) throw new Error(`Could not delete ${report.failed.length} objects under ${prefix}.`);
			await deleteAbandonedUpload(upload.id);
		}
		logger.info('Expired abandoned uploads', { expired: uploads.length });
		return { expired: uploads.length };
	},
});
