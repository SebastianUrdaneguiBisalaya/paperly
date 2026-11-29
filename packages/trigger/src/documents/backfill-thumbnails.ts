/**
 * `backfill-thumbnails`: renders the thumbnail of every processed document
 * that has none, e.g. those uploaded before thumbnails existed. Trigger it by
 * hand from the dashboard (no payload); new documents get theirs in
 * `ingest-document`.
 *
 * @module
 */

import { logger, task } from '@trigger.dev/sdk';
import { BACKFILL_MACHINE, BACKFILL_MAX_DURATION, cleanupConcurrency } from '../limits';
import { getStorage, orThrow } from '../shared/services';
import { documentsWithoutThumbnail } from './repository';
import { storeThumbnail } from './thumbnail';

/** Documents loaded per query. */
const BATCH_SIZE = 50;

/**
 * Safe to re-run: documents that got a thumbnail are no longer selected.
 * One document at a time, so memory holds a single page; those that fail are
 * skipped for the rest of the run and picked up by the next one.
 */
export const backfillThumbnails = task({
	concurrency: cleanupConcurrency,
	id: 'backfill-thumbnails',
	machine: BACKFILL_MACHINE,
	maxDuration: BACKFILL_MAX_DURATION,
	run: async () => {
		const storage = getStorage();
		const failed: string[] = [];
		let rendered = 0;
		for (;;) {
			const batch = await documentsWithoutThumbnail(failed, BATCH_SIZE);
			if (batch.length === 0) break;
			for (const document of batch) {
				const source = orThrow(await storage.createDownload({ key: document.storageKey }));
				if (await storeThumbnail(document, source.url)) rendered += 1;
				else failed.push(document.id);
			}
		}
		logger.info('Backfilled thumbnails', { failed: failed.length, rendered });
		return { failed: failed.length, rendered };
	},
});
