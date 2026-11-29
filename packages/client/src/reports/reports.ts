/**
 * Queries and mutations of the reports of a workspace: the list, a report,
 * its versions, its pending AI revision and the PDF export.
 *
 * @module
 */

import { operationSchema, reportDocumentSchema } from '@paperly/report-blocks';
import { type InfiniteData, infiniteQueryOptions, type QueryClient, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { ClientError } from '../api/errors';
import { type Page, pageParams, pageSchema } from '../api/page';
import { requestApi, unwrap } from '../api/request';
import { followReportRun } from './run-store';

/** Where a report is in its generation. */
export const reportStatusSchema = z.enum(['generating', 'ready', 'failed']);

/** Where a report is in its generation. */
export type ReportStatus = z.infer<typeof reportStatusSchema>;

/** A report of the workspace. */
export const reportSchema = z
	.object({
		createdAt: z.coerce.date(),
		/** The version shown; `null` until version 1 is generated. */
		currentVersionId: z.string().nullable(),
		id: z.string(),
		status: reportStatusSchema,
		title: z.string(),
		updatedAt: z.coerce.date(),
	})
	.readonly();

/** A report of the workspace. */
export type ReportSummary = z.infer<typeof reportSchema>;

/** A created report with its `generate-report` run and a token to follow it. */
const createdReportSchema = z.object({ report: reportSchema, runId: z.string(), token: z.string() }).readonly();

const versionFields = {
	createdAt: z.coerce.date(),
	hasPdf: z.boolean(),
	id: z.string(),
	/** The instruction of an AI change; `null` for other origins. */
	message: z.string().nullable(),
	origin: z.enum(['ai_generate', 'ai_revise', 'user_edit', 'restore']),
	parentVersionId: z.string().nullable(),
	version: z.number(),
};

/** A version as listed, or as returned by a commit, a restore or an accepted revision. */
export const versionSummarySchema = z.object(versionFields).readonly();

/** A version as listed. */
export type VersionSummary = z.infer<typeof versionSummarySchema>;

/** A version with its content. */
export const versionSchema = z.object({ ...versionFields, content: reportDocumentSchema }).readonly();

/** A version with its content. */
export type ReportVersion = z.infer<typeof versionSchema>;

/** An AI revision awaiting accept or reject, made on the current version. */
const revisionFields = {
	baseVersion: z.number(),
	baseVersionId: z.string(),
	createdAt: z.coerce.date(),
	id: z.string(),
	instruction: z.string(),
	source: z.enum(['editor', 'chat']),
};

/** The latest AI revision on the current version: being written or failed (no operations), or awaiting accept or reject. */
export const pendingRevisionSchema = z.discriminatedUnion('status', [
	z.object({ ...revisionFields, operations: z.null(), status: z.enum(['generating', 'failed']) }).readonly(),
	z.object({ ...revisionFields, operations: z.array(operationSchema).readonly(), status: z.literal('ready') }).readonly(),
]);

/** The latest AI revision on the current version: being written, awaiting a decision, or failed. */
export type PendingRevision = z.infer<typeof pendingRevisionSchema>;

/** An AI revision awaiting accept or reject. */
export type ReadyRevision = Extract<PendingRevision, { readonly status: 'ready' }>;

const reportsPageSchema = pageSchema(reportSchema);
const deletedSchema = z.object({ id: z.string() }).readonly();
const exportSchema = z.object({ status: z.enum(['ready', 'exporting']), versionId: z.string() }).readonly();
const downloadSchema = z.object({ expiresAt: z.coerce.date(), url: z.string() }).readonly();

/** How often a report or a revision being written is refetched when its run is not followed in realtime. */
const GENERATING_POLL_MS = 5000;

/** How often, and how many times, an exporting PDF is checked. */
const PDF_POLL_MS = 2000;
const PDF_POLL_ATTEMPTS = 90;

/** Query keys of the reports; invalidating `lists` refetches every list of the workspace. */
export const reportKeys = {
	all: ['reports'] as const,
	lists: (workspaceId: string) => [...reportKeys.all, 'list', workspaceId] as const,
	list: (workspaceId: string, q: string) => [...reportKeys.lists(workspaceId), q] as const,
	detail: (workspaceId: string, reportId: string) => [...reportKeys.all, 'detail', workspaceId, reportId] as const,
	version: (workspaceId: string, reportId: string, versionId: string) => [...reportKeys.all, 'version', workspaceId, reportId, versionId] as const,
	pending: (workspaceId: string, reportId: string) => [...reportKeys.all, 'pending', workspaceId, reportId] as const,
	versions: (workspaceId: string, reportId: string) => [...reportKeys.all, 'versions', workspaceId, reportId] as const,
};

function reportsPath(workspaceId: string): string {
	return `/api/workspaces/${encodeURIComponent(workspaceId)}/reports`;
}

/** The API path of a report. */
export function reportPath(workspaceId: string, reportId: string): string {
	return `${reportsPath(workspaceId)}/${encodeURIComponent(reportId)}`;
}

function versionPath(workspaceId: string, reportId: string, versionId: string): string {
	return `${reportPath(workspaceId, reportId)}/versions/${encodeURIComponent(versionId)}`;
}

function revisionPath(workspaceId: string, reportId: string, revisionId: string): string {
	return `${reportPath(workspaceId, reportId)}/revisions/${encodeURIComponent(revisionId)}`;
}

/** The page param of the first page: no cursor. Returned from a function so its type stays `string | null`. */
function firstPage(): string | null {
	return null;
}

function anyGenerating(data: InfiniteData<Page<ReportSummary>> | undefined): boolean {
	return data?.pages.some(page => page.items.some(report => report.status === 'generating')) ?? false;
}

/**
 * The reports of a workspace, newest first, one page at a time
 * (`GET .../reports`). Refetched while one of them is being generated.
 *
 * @param q - Filters by title, case-insensitive; empty for every report.
 */
export function reportsQuery(workspaceId: string, q = '') {
	return infiniteQueryOptions({
		getNextPageParam: (page: Page<ReportSummary>) => page.nextCursor,
		initialPageParam: firstPage(),
		queryFn: async ({ pageParam, signal }) => unwrap(await requestApi(`${reportsPath(workspaceId)}${pageParams(pageParam, q ? { q } : {})}`, reportsPageSchema, { signal })),
		queryKey: reportKeys.list(workspaceId, q),
		refetchInterval: query => (anyGenerating(query.state.data) ? GENERATING_POLL_MS : false),
	});
}

/** A report with its status and current version (`GET .../reports/[reportId]`); refetched while it is being generated. */
export function reportQuery(workspaceId: string, reportId: string) {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi(reportPath(workspaceId, reportId), reportSchema, { signal })),
		queryKey: reportKeys.detail(workspaceId, reportId),
		refetchInterval: query => (query.state.data?.status === 'generating' ? GENERATING_POLL_MS : false),
	});
}

/** A version with its content (`GET .../versions/[versionId]`). Versions never change. */
export function versionQuery(workspaceId: string, reportId: string, versionId: string) {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi(versionPath(workspaceId, reportId, versionId), versionSchema, { signal })),
		queryKey: reportKeys.version(workspaceId, reportId, versionId),
		staleTime: Number.POSITIVE_INFINITY,
	});
}

/**
 * The AI revision on the current version being written or awaiting a
 * decision, or `null` (`GET .../revisions/pending`). Refetched while it is
 * being written, so it is followed even without its run token (after a reload).
 */
export function pendingRevisionQuery(workspaceId: string, reportId: string) {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi(`${reportPath(workspaceId, reportId)}/revisions/pending`, pendingRevisionSchema.nullable(), { signal })),
		queryKey: reportKeys.pending(workspaceId, reportId),
		refetchInterval: query => (query.state.data?.status === 'generating' ? GENERATING_POLL_MS : false),
	});
}

/** What a new report is created with. */
export interface NewReport {
	/** A conversation whose messages and citations the report is written from. */
	readonly conversationId?: string;
	/** The documents it is written from: the open tabs. */
	readonly documentIds: readonly string[];
	readonly title: string;
}

/**
 * Creates a report and starts its generation (`POST .../reports`), follows
 * the run in realtime and refetches the lists.
 */
export function useCreateReport(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (input: NewReport) =>
			unwrap(await requestApi(reportsPath(workspaceId), createdReportSchema, { body: JSON.stringify(input), headers: { 'Content-Type': 'application/json' }, method: 'POST' })),
		onSuccess: async ({ report, runId, token }) => {
			queryClient.setQueryData(reportKeys.detail(workspaceId, report.id), report);
			followReportRun(report.id, { kind: 'generate', runId, token });
			await queryClient.invalidateQueries({ queryKey: reportKeys.lists(workspaceId) });
		},
	});
}

/** Renames a report (`PATCH .../reports/[reportId]`) and refetches the lists and the report. */
export function useRenameReport(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async ({ reportId, title }: { readonly reportId: string; readonly title: string }) =>
			unwrap(await requestApi(reportPath(workspaceId, reportId), reportSchema, { body: JSON.stringify({ title }), headers: { 'Content-Type': 'application/json' }, method: 'PATCH' })),
		onSuccess: async report => {
			queryClient.setQueryData(reportKeys.detail(workspaceId, report.id), report);
			await queryClient.invalidateQueries({ queryKey: reportKeys.lists(workspaceId) });
		},
	});
}

/** Deletes a report (`DELETE .../reports/[reportId]`), drops its cached data and refetches the lists. */
export function useDeleteReport(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (reportId: string) => unwrap(await requestApi(reportPath(workspaceId, reportId), deletedSchema, { method: 'DELETE' })),
		onSuccess: async (_, reportId) => {
			for (const key of [reportKeys.detail(workspaceId, reportId), reportKeys.pending(workspaceId, reportId)]) queryClient.removeQueries({ queryKey: key });
			await queryClient.invalidateQueries({ queryKey: reportKeys.lists(workspaceId) });
		},
	});
}

/** Accepts an AI revision (`POST .../revisions/[revisionId]/accept`): it becomes the current version. */
export function useAcceptRevision(workspaceId: string, reportId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (revisionId: string) => unwrap(await requestApi(`${revisionPath(workspaceId, reportId, revisionId)}/accept`, versionSummarySchema, { method: 'POST' })),
		onSettled: () => refetchReport(queryClient, workspaceId, reportId),
	});
}

/** Rejects an AI revision (`POST .../revisions/[revisionId]/reject`); nothing is saved. */
export function useRejectRevision(workspaceId: string, reportId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (revisionId: string) => unwrap(await requestApi(`${revisionPath(workspaceId, reportId, revisionId)}/reject`, deletedSchema, { method: 'POST' })),
		onSettled: () => queryClient.invalidateQueries({ queryKey: reportKeys.pending(workspaceId, reportId) }),
	});
}

/**
 * Exports a version to PDF (`POST .../versions/[versionId]/pdf`), waits until
 * the PDF is stored and resolves with its presigned download URL
 * (`GET .../pdf`). Fails with `timeout` when it takes too long.
 */
export function useExportReportPdf(workspaceId: string, reportId: string) {
	return useMutation({
		mutationFn: async (versionId: string) => {
			const path = `${versionPath(workspaceId, reportId, versionId)}/pdf`;
			unwrap(await requestApi(path, exportSchema, { method: 'POST' }));
			for (let attempt = 0; attempt < PDF_POLL_ATTEMPTS; attempt += 1) {
				const download = await requestApi(path, downloadSchema);
				if (download.ok) return download.data;
				// `not_found` until the export run stores the PDF.
				if (download.error.code !== 'not_found') throw download.error;
				await new Promise(resolve => setTimeout(resolve, PDF_POLL_MS));
			}
			throw new ClientError('timeout', 'The PDF export is taking too long.');
		},
	});
}

/** Refetches a report, its pending revision, its versions and the lists, e.g. after its run ends or a new version. */
export async function refetchReport(queryClient: QueryClient, workspaceId: string, reportId: string): Promise<void> {
	await Promise.all([
		queryClient.invalidateQueries({ queryKey: reportKeys.detail(workspaceId, reportId) }),
		queryClient.invalidateQueries({ queryKey: reportKeys.pending(workspaceId, reportId) }),
		queryClient.invalidateQueries({ queryKey: reportKeys.versions(workspaceId, reportId) }),
		queryClient.invalidateQueries({ queryKey: reportKeys.lists(workspaceId) }),
	]);
}

/** Writes a report's status into the cached report and lists, before they refetch. */
export function setCachedReportStatus(queryClient: QueryClient, workspaceId: string, reportId: string, status: ReportStatus): void {
	queryClient.setQueryData(reportKeys.detail(workspaceId, reportId), (report: ReportSummary | undefined) => (report ? { ...report, status } : report));
	queryClient.setQueriesData({ queryKey: reportKeys.lists(workspaceId) }, (data: InfiniteData<Page<ReportSummary>> | undefined) =>
		data ? { ...data, pages: data.pages.map(page => ({ ...page, items: page.items.map(report => (report.id === reportId ? { ...report, status } : report)) })) } : data
	);
}
