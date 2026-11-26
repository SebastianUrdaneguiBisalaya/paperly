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
import type { GenerateReportTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks, auth as triggerAuth } from '@trigger.dev/sdk';
import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { z } from 'zod';
import { attempt, failure, fromBilling, type ReportsResult, success } from '../errors';
import type { CreateReportBody, ListReportsQuery } from './schemas';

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
 * With a conversation, the report is written from its messages and citations
 * too. If the task cannot be triggered, the report is deleted.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param body - The validated title and optional conversation.
 * @returns The report (`generating`) with its run and a token to follow it,
 * `not_found` for a conversation outside the workspace, `quota_exceeded`, or a `*_error`.
 */
export async function createReport(access: WorkspaceAccess, body: CreateReportBody): Promise<ReportsResult<CreatedReport>> {
	const quota = await checkQuota(access.userId, { kind: 'ai_request' });
	if (!quota.ok) return fromBilling(quota.error);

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
			.values({ conversationId: body.conversationId ?? null, createdBy: access.userId, title: body.title, workspaceId: access.workspaceId })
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
