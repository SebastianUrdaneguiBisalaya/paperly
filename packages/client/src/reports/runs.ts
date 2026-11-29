'use client';

/**
 * Follows a report's run in realtime and writes its outcome into the cache.
 *
 * @module
 */

import { useQueryClient } from '@tanstack/react-query';
import { useRealtimeRun } from '@trigger.dev/react-hooks';
import { useEffect, useRef } from 'react';
import { refetchReport, setCachedReportStatus } from './reports';
import { type FollowedRun, forgetReportRun, useRunStore } from './run-store';

/**
 * The run of a report being followed, if any. When it ends, its status is
 * written into the cached report and lists, then they refetch.
 *
 * @param onEnd - Called once when the run ends, with its kind and whether it succeeded.
 * @returns The kind of run while it runs; `null` when none is followed.
 */
export function useReportRunProgress(workspaceId: string, reportId: string, onEnd?: (kind: FollowedRun['kind'], succeeded: boolean) => void): FollowedRun['kind'] | null {
	const queryClient = useQueryClient();
	const onEndRef = useRef(onEnd);
	useEffect(() => {
		onEndRef.current = onEnd;
	}, [onEnd]);
	const followed = useRunStore(state => state.runs[reportId] ?? null);
	const { run } = useRealtimeRun(followed?.runId ?? '', { accessToken: followed?.token, enabled: followed !== null, skipColumns: ['payload', 'output'] });
	const ended = run?.isSuccess ? 'success' : run?.isFailed ? 'failed' : null;

	useEffect(() => {
		if (!followed || !ended) return;
		if (followed.kind === 'generate') setCachedReportStatus(queryClient, workspaceId, reportId, ended === 'success' ? 'ready' : 'failed');
		forgetReportRun(reportId, followed.runId);
		onEndRef.current?.(followed.kind, ended === 'success');
		void refetchReport(queryClient, workspaceId, reportId);
	}, [ended, followed, queryClient, reportId, workspaceId]);

	return followed && !ended ? followed.kind : null;
}
