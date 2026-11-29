/**
 * Reports of a workspace: create (starting `generate-report`) and list. Every
 * function expects a {@link WorkspaceAccess} from `requireWorkspaceAccess` and
 * filters by its `workspaceId`.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { checkQuota } from '@paperly/billing';
import { db } from '@paperly/database';
import { afterCursor, countOf, cursorTimestamp, escapeLike, type Page, toPage } from '@paperly/database/pagination';
import { conversations, type reportStatus, reports } from '@paperly/database/schema';
import { resolveDocumentScope } from '@paperly/documents';
import { reportPrefix } from '@paperly/storage';
import type { GenerateReportTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks, auth as triggerAuth } from '@trigger.dev/sdk';
import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { z } from 'zod';
import { attempt, failure, fromBilling, fromDocuments, fromStorage, type ReportsResult, success } from '../errors';
import { getStorage } from '../shared/storage';
import type { CreateReportBody, ListReportsQuery, RenameReportBody } from './schemas';

/** Where a report is in its generation. */
export type ReportStatus = (typeof reportStatus.enumValues)[number];

/** A report as listed in its workspace. */
export interface ReportSummary {
	readonly createdAt: Date;
	/** The version shown and edited; `null` until version 1 is generated. */
	readonly currentVersionId: string | null;
	readonly id: string;
	readonly status: ReportStatus;
	readonly title: string;
	readonly updatedAt: Date;
}

/** A created report and its `generate-report` run, to follow the generation in realtime. */
export interface CreatedReport {
	readonly report: ReportSummary;
	readonly runId: string;
	/** A read-only Trigger.dev token scoped to the run. */
	readonly token: string;
}

/** How long a generation token can be used. */
const GENERATION_TOKEN_TTL = '1h';

const idSchema = z.uuid();

const summaryColumns = {
	createdAt: reports.createdAt,
	currentVersionId: reports.currentVersionId,
	id: reports.id,
	status: reports.status,
	title: reports.title,
	updatedAt: reports.updatedAt,
};

/**
 * Creates a report and starts `generate-report`, if the user has credits left.
 * It is written from the given documents (only those processed when it is
 * generated are searched) and, with a conversation, from its messages and
 * citations too. If the task cannot be triggered, the report is deleted.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param body - The validated title, documents and optional conversation.
 * @returns The report (`generating`) with its run and a token to follow it,
 * `not_found` for a conversation or a document outside the workspace,
 * `conflict` when none of the documents is processed yet, `quota_exceeded`, or a `*_error`.
 */
export async function createReport(access: WorkspaceAccess, body: CreateReportBody): Promise<ReportsResult<CreatedReport>> {
	const quota = await checkQuota(access.userId, { kind: 'ai_request' });
	if (!quota.ok) return fromBilling(quota.error);

	const scope = await resolveDocumentScope(access, body.documentIds);
	if (!scope.ok) return fromDocuments(scope.error);
	if (scope.data.readyIds.length === 0) return failure('conflict', 'The selected documents are still being processed.');

	if (body.conversationId !== undefined) {
		const { conversationId } = body;
		if (!idSchema.safeParse(conversationId).success) return failure('not_found', 'Conversation not found.');
		const found = await attempt('database_error', 'Could not load the conversation.', () =>
			db
				.select({ id: conversations.id })
				.from(conversations)
				.where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, access.workspaceId)))
				.limit(1)
		);
		if (!found.ok) return found;
		if (found.data.length === 0) return failure('not_found', 'Conversation not found.');
	}

	const created = await attempt('database_error', 'Could not create the report.', () =>
		db
			.insert(reports)
			.values({ conversationId: body.conversationId ?? null, createdBy: access.userId, documentIds: [...scope.data.documentIds], title: body.title, workspaceId: access.workspaceId })
			.returning(summaryColumns)
	);
	if (!created.ok) return created;
	const [report] = created.data;
	if (!report) return failure('database_error', 'The report insert returned no row.');

	const started = await attempt('task_error', 'Could not trigger the report generation.', async () => {
		const handle = await tasks.trigger<GenerateReportTask>(
			'generate-report',
			{ reportId: report.id },
			{ idempotencyKey: await idempotencyKeys.create(`generate-report-${report.id}`, { scope: 'global' }) }
		);
		const token = await triggerAuth.createPublicToken({ expirationTime: GENERATION_TOKEN_TTL, scopes: { read: { runs: [handle.id] } } });
		return { report, runId: handle.id, token };
	});
	if (!started.ok) await attempt('database_error', 'Could not delete the report.', () => db.delete(reports).where(eq(reports.id, report.id)));
	return started;
}

/**
 * One page of the reports of the workspace, newest first.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 * @param query - The page (`cursor`, `limit`) and the optional title filter `q`.
 */
export async function listReports(access: WorkspaceAccess, query: ListReportsQuery): Promise<ReportsResult<Page<ReportSummary>>> {
	return await attempt('database_error', 'Could not list reports.', async () => {
		const filters = and(eq(reports.workspaceId, access.workspaceId), query.q ? ilike(reports.title, `%${escapeLike(query.q)}%`) : undefined);
		const [rows, counted] = await Promise.all([
			db
				.select({ ...summaryColumns, cursorAt: cursorTimestamp(reports.createdAt) })
				.from(reports)
				.where(and(filters, query.cursor ? afterCursor(reports.createdAt, reports.id, query.cursor) : undefined))
				.orderBy(desc(reports.createdAt), desc(reports.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(reports).where(filters),
		]);
		return toPage(rows, query.limit, countOf(counted));
	});
}

/**
 * A report of the workspace: its status and current version, e.g. after a
 * reload while it is generating.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 * @param reportId - The report.
 * @returns The report, or `not_found`.
 */
export async function getReport(access: WorkspaceAccess, reportId: string): Promise<ReportsResult<ReportSummary>> {
	if (!idSchema.safeParse(reportId).success) return notFound();
	const rows = await attempt('database_error', 'Could not load the report.', () =>
		db
			.select(summaryColumns)
			.from(reports)
			.where(and(eq(reports.id, reportId), eq(reports.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [report] = rows.data;
	return report ? success(report) : notFound();
}

/**
 * Renames a report. The title of its versions' content is left as written.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param reportId - The report.
 * @param body - The new title.
 * @returns The renamed report, or `not_found`.
 */
export async function renameReport(access: WorkspaceAccess, reportId: string, body: RenameReportBody): Promise<ReportsResult<ReportSummary>> {
	if (!idSchema.safeParse(reportId).success) return notFound();
	const rows = await attempt('database_error', 'Could not rename the report.', () =>
		db
			.update(reports)
			.set({ title: body.title })
			.where(and(eq(reports.id, reportId), eq(reports.workspaceId, access.workspaceId)))
			.returning(summaryColumns)
	);
	if (!rows.ok) return rows;
	const [report] = rows.data;
	return report ? success(report) : notFound();
}

/**
 * Deletes a report with its versions and revisions (cascade), then its
 * exported PDFs. The rows go first, so no version points to a deleted PDF; a
 * failure to delete the PDFs afterwards is logged and leaves them orphaned
 * under the report's prefix, without failing the deletion.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param reportId - The report.
 * @returns Its id, or `not_found`.
 */
export async function deleteReport(access: WorkspaceAccess, reportId: string): Promise<ReportsResult<{ readonly id: string }>> {
	if (!idSchema.safeParse(reportId).success) return notFound();
	const prefix = reportPrefix({ reportId, workspaceId: access.workspaceId });
	if (!prefix.ok) return fromStorage(prefix.error);
	const storage = getStorage();
	if (!storage.ok) return storage;

	const deleted = await attempt('database_error', 'Could not delete the report.', () =>
		db
			.delete(reports)
			.where(and(eq(reports.id, reportId), eq(reports.workspaceId, access.workspaceId)))
			.returning({ id: reports.id })
	);
	if (!deleted.ok) return deleted;
	if (deleted.data.length === 0) return notFound();

	const removed = await storage.data.deleteByPrefix(prefix.data);
	if (!removed.ok) console.error(`[reports] Could not delete the PDFs of report ${reportId}.`, removed.error);
	return success({ id: reportId });
}

function notFound() {
	return failure('not_found', 'Report not found.');
}
