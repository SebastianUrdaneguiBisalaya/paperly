/**
 * The versions of a report: the history, committing the editor's changes and
 * restoring an old version.
 *
 * @module
 */

import type { Operation } from '@paperly/report-blocks';
import { infiniteQueryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { type Page, pageParams, pageSchema } from '../api/page';
import { requestApi, unwrap } from '../api/request';
import { refetchReport, reportKeys, reportPath, type VersionSummary, versionSummarySchema } from './reports';

const versionsPageSchema = pageSchema(versionSummarySchema);

/** The page param of the first page: no cursor. Returned from a function so its type stays `string | null`. */
function firstPage(): string | null {
	return null;
}

/** The versions of a report, newest first, one page at a time (`GET .../versions`). */
export function versionsQuery(workspaceId: string, reportId: string) {
	return infiniteQueryOptions({
		getNextPageParam: (page: Page<VersionSummary>) => page.nextCursor,
		initialPageParam: firstPage(),
		queryFn: async ({ pageParam, signal }) => unwrap(await requestApi(`${reportPath(workspaceId, reportId)}/versions${pageParams(pageParam)}`, versionsPageSchema, { signal })),
		queryKey: reportKeys.versions(workspaceId, reportId),
	});
}

/** What a commit sends: the operations made on top of `baseVersion`. */
export interface Commit {
	readonly baseVersion: number;
	readonly operations: readonly Operation[];
}

/**
 * Commits operations as a new version (`POST .../versions`). Fails with
 * `conflict` when `baseVersion` is no longer the current version.
 */
export async function commitVersion(workspaceId: string, reportId: string, commit: Commit) {
	return await requestApi(`${reportPath(workspaceId, reportId)}/versions`, versionSummarySchema, {
		body: JSON.stringify(commit),
		headers: { 'Content-Type': 'application/json' },
		method: 'POST',
	});
}

/** Restores a version as a new one on top of the current one (`POST .../versions/[versionId]/restore`). */
export function useRestoreVersion(workspaceId: string, reportId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (versionId: string) =>
			unwrap(await requestApi(`${reportPath(workspaceId, reportId)}/versions/${encodeURIComponent(versionId)}/restore`, versionSummarySchema, { method: 'POST' })),
		onSettled: () => refetchReport(queryClient, workspaceId, reportId),
	});
}
