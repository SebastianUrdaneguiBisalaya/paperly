/**
 * The report runs known in this tab with a token to follow them in realtime:
 * a generation started from the "New report" dialog, or a generation or
 * revision the chat agent started. Tokens are never stored, so after a reload
 * the report is polled instead.
 *
 * @module
 */

import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

/** A `generate-report` or `revise-report` run of a report. */
export interface FollowedRun {
	readonly kind: 'generate' | 'revise';
	readonly runId: string;
	/** A read-only Trigger.dev token scoped to the run. */
	readonly token: string;
}

/** The followed run of each report, by report id. */
export const useRunStore = create<{ readonly runs: Readonly<Record<string, FollowedRun>> }>(() => ({ runs: {} }));

/** The reports whose run is followed in this tab. */
export function useFollowedReportIds(): readonly string[] {
	return useRunStore(useShallow(state => Object.keys(state.runs)));
}

/** Follows a run of a report until it ends. */
export function followReportRun(reportId: string, run: FollowedRun): void {
	useRunStore.setState(state => (state.runs[reportId]?.runId === run.runId ? state : { runs: { ...state.runs, [reportId]: run } }));
}

/** Stops following a run, unless the report already follows a newer one. */
export function forgetReportRun(reportId: string, runId: string): void {
	useRunStore.setState(state => {
		if (state.runs[reportId]?.runId !== runId) return state;
		const { [reportId]: _, ...runs } = state.runs;
		return { runs };
	});
}
