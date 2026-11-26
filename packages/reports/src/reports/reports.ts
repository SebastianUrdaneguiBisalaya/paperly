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
import { type reportStatus, reports } from '@paperly/database/schema';
import type { GenerateReportTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks } from '@trigger.dev/sdk';
import { desc, eq } from 'drizzle-orm';
import { attempt, failure, fromBilling, type ReportsResult, success } from '../errors';
import type { CreateReportBody } from './schemas';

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
 * If the task cannot be triggered, the report is deleted.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param body - The validated title.
 * @returns The report (`generating`), `quota_exceeded`, or a `*_error`.
 */
export async function createReport(access: WorkspaceAccess, body: CreateReportBody): Promise<ReportsResult<ReportSummary>> {
	const quota = await checkQuota(access.userId, { kind: 'ai_request' });
	if (!quota.ok) return fromBilling(quota.error);

	const created = await attempt('database_error', 'Could not create the report.', () =>
		db.insert(reports).values({ createdBy: access.userId, title: body.title, workspaceId: access.workspaceId }).returning(summaryColumns)
	);
	if (!created.ok) return created;
	const [report] = created.data;
	if (!report) return failure('database_error', 'The report insert returned no row.');

	const triggered = await attempt('task_error', 'Could not trigger the report generation.', async () =>
		tasks.trigger<GenerateReportTask>('generate-report', { reportId: report.id }, { idempotencyKey: await idempotencyKeys.create(`generate-report-${report.id}`, { scope: 'global' }) })
	);
	if (!triggered.ok) {
		await attempt('database_error', 'Could not delete the report.', () => db.delete(reports).where(eq(reports.id, report.id)));
		return triggered;
	}
	return success(report);
}

/**
 * The reports of the workspace, newest first.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 */
export async function listReports(access: WorkspaceAccess): Promise<ReportsResult<readonly ReportSummary[]>> {
	return await attempt('database_error', 'Could not list reports.', () =>
		db.select(summaryColumns).from(reports).where(eq(reports.workspaceId, access.workspaceId)).orderBy(desc(reports.createdAt))
	);
}
