'use client';

/**
 * Follows the run of a report the agent started, while its token is known
 * (only during the answer's stream; stored actions have no token).
 *
 * @module
 */

import { useRealtimeRun } from '@trigger.dev/react-hooks';
import type { ReportAction } from './entries';

/** Where a report action is: its run going, finished, failed, or not followed (no token). */
export type ReportRunStatus = 'running' | 'done' | 'failed' | 'unknown';

/**
 * The status of a report action's run.
 *
 * @param action - A report action; one that is not done, or has no token, is not followed.
 */
export function useReportRun(action: ReportAction): ReportRunStatus {
	const follow = action.state === 'done' && action.runId !== null && action.token !== null;
	const { run } = useRealtimeRun(action.runId ?? '', { accessToken: action.token ?? undefined, enabled: follow, skipColumns: ['payload', 'output'] });
	if (!follow) return 'unknown';
	if (!run) return 'running';
	return run.isSuccess ? 'done' : run.isFailed ? 'failed' : 'running';
}
