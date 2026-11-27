/**
 * How the latest revision of a report shows to the client. Pure, so it is
 * tested without a database.
 *
 * @module
 */

import type { reportRevisions } from '@paperly/database/schema';

/** The status of a revision as the client sees it. */
export type PendingStatus = 'generating' | 'ready' | 'failed';

/**
 * After this long, a revision still `generating` is reported as `failed`:
 * its run was lost (e.g. a crash before `onFailure`). Well past
 * `revise-report`'s 15-minute maximum duration plus time in the queue.
 */
export const STALE_REVISION_MS = 60 * 60 * 1000;

/**
 * The status the client sees: `null` once accepted or rejected, and `failed`
 * when it has been `generating` for longer than {@link STALE_REVISION_MS}.
 *
 * @param status - The stored status.
 * @param createdAt - When the revision was requested.
 * @param now - The current time.
 */
export function pendingStatus(status: (typeof reportRevisions.status.enumValues)[number], createdAt: Date, now: Date): PendingStatus | null {
	if (status === 'applied' || status === 'rejected') return null;
	if (status === 'generating' && now.getTime() - createdAt.getTime() > STALE_REVISION_MS) return 'failed';
	return status;
}
