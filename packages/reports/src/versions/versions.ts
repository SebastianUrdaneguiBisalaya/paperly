/**
 * Report versions, Git-like: every change is a new version on top of the
 * current one, and history is never rewritten. Commits, restores, reads and
 * PDF exports. Every function expects a {@link WorkspaceAccess} from
 * `requireWorkspaceAccess` and filters by its `workspaceId`.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { countOf, type Page, pageOf } from '@paperly/database/pagination';
import { reports, type reportVersionOrigin, reportVersions } from '@paperly/database/schema';
import { diffReports, type Operation, type ReportDocument } from '@paperly/report-blocks';
import { type PresignedDownload, Storage } from '@paperly/storage';
import type { ExportReportVersionTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks } from '@trigger.dev/sdk';
import { and, count, desc, eq, lt } from 'drizzle-orm';
import { z } from 'zod';
import { attempt, failure, fromStorage, type ReportsFailure, type ReportsResult, success } from '../errors';
import { type CurrentVersion, type PlannedVersion, planCommit } from './plan-commit';
import type { CommitBody, ListVersionsQuery } from './schemas';

/** What produced a version. */
export type VersionOrigin = (typeof reportVersionOrigin.enumValues)[number];

/** A version as listed in the history. */
export interface VersionSummary {
	readonly createdAt: Date;
	readonly createdBy: string;
	/** Whether its PDF was exported. */
	readonly hasPdf: boolean;
	readonly id: string;
	/** The instruction of an AI change; `null` for other origins. */
	readonly message: string | null;
	readonly origin: VersionOrigin;
	readonly parentVersionId: string | null;
	readonly version: number;
}

/** A version with its content and the operations that produced it. */
export interface VersionDetail extends VersionSummary {
	readonly content: ReportDocument;
	readonly operations: readonly Operation[];
}

/** Where a version's PDF is: already stored, or being rendered by `export-report-version`. */
export interface VersionExport {
	readonly status: 'ready' | 'exporting';
	readonly versionId: string;
}

/** A Drizzle transaction. */
export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const idSchema = z.uuid();

const summaryColumns = {
	createdAt: reportVersions.createdAt,
	createdBy: reportVersions.createdBy,
	id: reportVersions.id,
	message: reportVersions.message,
	origin: reportVersions.origin,
	parentVersionId: reportVersions.parentVersionId,
	storageKey: reportVersions.storageKey,
	version: reportVersions.version,
};

let storage: Storage | undefined;

/**
 * One page of the versions of a report, newest first. Keyed by the version
 * number, unique per report, so pages follow the history exactly.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 * @param reportId - The report.
 * @param query - The page (`cursor`, `limit`).
 */
export async function listVersions(access: WorkspaceAccess, reportId: string, query: ListVersionsQuery): Promise<ReportsResult<Page<VersionSummary>>> {
	if (!idSchema.safeParse(reportId).success) return notFound('Report');
	const filters = and(eq(reports.id, reportId), eq(reports.workspaceId, access.workspaceId));
	const rows = await attempt('database_error', 'Could not list the versions.', () =>
		Promise.all([
			db
				.select(summaryColumns)
				.from(reportVersions)
				.innerJoin(reports, eq(reports.id, reportVersions.reportId))
				.where(and(filters, query.cursor ? lt(reportVersions.version, query.cursor.version) : undefined))
				.orderBy(desc(reportVersions.version))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(reportVersions).innerJoin(reports, eq(reports.id, reportVersions.reportId)).where(filters),
		])
	);
	if (!rows.ok) return rows;
	const [versions, counted] = rows.data;
	if (versions.length === 0) {
		const report = await findReport(db, access, reportId);
		if (!report.ok) return report;
	}
	const page = pageOf(versions, query.limit, row => ({ version: row.version }), countOf(counted));
	return success({ ...page, items: page.items.map(toSummary) });
}

/**
 * One version of a report with its content.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 * @param reportId - The report.
 * @param versionId - The version.
 */
export async function getVersion(access: WorkspaceAccess, reportId: string, versionId: string): Promise<ReportsResult<VersionDetail>> {
	const row = await findVersion(access, reportId, versionId);
	if (!row.ok) return row;
	const { content, operations, ...summary } = row.data;
	return success({ ...toSummary(summary), content, operations });
}

/**
 * Commits operations on top of `baseVersion` as a new `user_edit` version and
 * makes it current. The report row is locked, so concurrent commits on the same
 * version cannot both succeed. A `set_title` also renames the report.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param reportId - The report.
 * @param body - The base version and the operations.
 * @returns The new version, `conflict` when `baseVersion` is outdated (nothing is created), `invalid_operations`, or `not_found`.
 */
export async function commitOperations(access: WorkspaceAccess, reportId: string, body: CommitBody): Promise<ReportsResult<VersionSummary>> {
	return await inReportTransaction(access, reportId, async (tx, current) => {
		const planned = planCommit(current, body.baseVersion, body.operations);
		if (!planned.ok) return planned;
		return success(await insertVersion(tx, access, reportId, planned.data, 'user_edit'));
	});
}

/**
 * Restores a version: creates a new `restore` version with its content on top
 * of the current one. History is never rewritten.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param reportId - The report.
 * @param versionId - The version to restore.
 * @returns The new version, or `not_found`.
 */
export async function restoreVersion(access: WorkspaceAccess, reportId: string, versionId: string): Promise<ReportsResult<VersionSummary>> {
	if (!idSchema.safeParse(versionId).success) return notFound('Version');
	return await inReportTransaction(access, reportId, async (tx, current) => {
		const [target] = await tx
			.select({ content: reportVersions.content })
			.from(reportVersions)
			.where(and(eq(reportVersions.id, versionId), eq(reportVersions.reportId, reportId)))
			.limit(1);
		if (!target) return notFound('Version');
		const planned: PlannedVersion = { content: target.content, operations: diffReports(current.content, target.content), parentVersionId: current.id, version: current.version + 1 };
		return success(await insertVersion(tx, access, reportId, planned, 'restore'));
	});
}

/**
 * Starts the PDF export of a version, unless it was already exported.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 * @param reportId - The report.
 * @param versionId - The version.
 * @returns `ready` when the PDF exists, `exporting` when `export-report-version` was triggered, or `not_found`.
 */
export async function exportVersionPdf(access: WorkspaceAccess, reportId: string, versionId: string): Promise<ReportsResult<VersionExport>> {
	const version = await findVersion(access, reportId, versionId);
	if (!version.ok) return version;
	if (version.data.storageKey) return success({ status: 'ready', versionId });

	const triggered = await attempt('task_error', 'Could not trigger the PDF export.', async () =>
		tasks.trigger<ExportReportVersionTask>('export-report-version', { versionId }, { idempotencyKey: await idempotencyKeys.create(`export-report-version-${versionId}`, { scope: 'global' }) })
	);
	return triggered.ok ? success({ status: 'exporting', versionId }) : triggered;
}

/**
 * Signs a download URL of a version's PDF.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 * @param reportId - The report.
 * @param versionId - The version.
 * @returns The URL, or `not_found` when the version does not exist or was not exported yet.
 */
export async function getVersionPdfUrl(access: WorkspaceAccess, reportId: string, versionId: string): Promise<ReportsResult<PresignedDownload>> {
	const version = await findVersion(access, reportId, versionId);
	if (!version.ok) return version;
	const { content, storageKey } = version.data;
	if (!storageKey) return failure('not_found', 'The PDF of this version has not been exported yet.');

	if (!storage) {
		const created = Storage.fromEnv();
		if (!created.ok) return fromStorage(created.error);
		storage = created.data;
	}
	const download = await storage.createDownload({ disposition: 'attachment', filename: `${content.title || 'Report'} v${version.data.version}.pdf`, key: storageKey });
	return download.ok ? success(download.data) : fromStorage(download.error);
}

/** Runs `operation` with the report row locked and its current version loaded. */
export async function inReportTransaction<T>(access: WorkspaceAccess, reportId: string, operation: (tx: Transaction, current: CurrentVersion) => Promise<ReportsResult<T>>): Promise<ReportsResult<T>> {
	if (!idSchema.safeParse(reportId).success) return notFound('Report');
	const result = await attempt('database_error', 'Could not change the report.', () =>
		db.transaction(async tx => {
			const report = await findReport(tx, access, reportId, true);
			if (!report.ok) return report;
			const { currentVersionId } = report.data;
			if (!currentVersionId) return failure('conflict', 'The report has no version yet; wait for its generation to finish.');
			const [current] = await tx
				.select({ content: reportVersions.content, id: reportVersions.id, version: reportVersions.version })
				.from(reportVersions)
				.where(eq(reportVersions.id, currentVersionId))
				.limit(1);
			if (!current) throw new Error(`The current version of report ${reportId} is missing.`);
			return await operation(tx, current);
		})
	);
	return result.ok ? result.data : result;
}

/** Inserts a planned version, makes it current and keeps the report title in sync. */
export async function insertVersion(
	tx: Transaction,
	access: WorkspaceAccess,
	reportId: string,
	planned: PlannedVersion,
	origin: VersionOrigin,
	message: string | null = null
): Promise<VersionSummary> {
	const [inserted] = await tx
		.insert(reportVersions)
		.values({
			content: planned.content,
			createdBy: access.userId,
			message,
			operations: planned.operations,
			origin,
			parentVersionId: planned.parentVersionId,
			reportId,
			version: planned.version,
		})
		.returning(summaryColumns);
	if (!inserted) throw new Error('The version insert returned no row.');
	const title = planned.content.title.trim();
	await tx
		.update(reports)
		.set(title ? { currentVersionId: inserted.id, title } : { currentVersionId: inserted.id })
		.where(eq(reports.id, reportId));
	return toSummary(inserted);
}

/** Loads a report of the workspace, optionally locking its row. */
async function findReport(
	executor: Transaction | typeof db,
	access: WorkspaceAccess,
	reportId: string,
	lock = false
): Promise<ReportsResult<{ readonly currentVersionId: string | null; readonly id: string }>> {
	const query = executor
		.select({ currentVersionId: reports.currentVersionId, id: reports.id })
		.from(reports)
		.where(and(eq(reports.id, reportId), eq(reports.workspaceId, access.workspaceId)))
		.limit(1);
	const [report] = lock ? await query.for('update') : await query;
	return report ? success(report) : notFound('Report');
}

/** Loads a version of a report of the workspace. */
async function findVersion(access: WorkspaceAccess, reportId: string, versionId: string) {
	if (!idSchema.safeParse(reportId).success) return notFound('Report');
	if (!idSchema.safeParse(versionId).success) return notFound('Version');
	const rows = await attempt('database_error', 'Could not load the version.', () =>
		db
			.select({ ...summaryColumns, content: reportVersions.content, operations: reportVersions.operations })
			.from(reportVersions)
			.innerJoin(reports, eq(reports.id, reportVersions.reportId))
			.where(and(eq(reportVersions.id, versionId), eq(reports.id, reportId), eq(reports.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [version] = rows.data;
	return version ? success(version) : notFound('Version');
}

function toSummary({ storageKey, ...row }: Omit<VersionSummary, 'hasPdf'> & { readonly storageKey: string | null }): VersionSummary {
	return { ...row, hasPdf: storageKey !== null };
}

function notFound(what: 'Report' | 'Version'): ReportsFailure {
	return failure('not_found', `${what} not found.`);
}
