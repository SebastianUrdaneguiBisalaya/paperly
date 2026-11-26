/**
 * Database access of the report task. Helpers throw on failure so the task
 * attempt fails and Trigger.dev retries it.
 *
 * @module
 */

import { db } from '@paperly/database';
import { reports, reportVersions } from '@paperly/database/schema';
import { diffReports, type ReportDocument } from '@paperly/report-blocks';
import { and, eq } from 'drizzle-orm';

/** What the task needs about a report. */
export interface ReportRecord {
	/** The version shown and edited; `null` until version 1 is generated. */
	readonly currentVersionId: string | null;
	readonly id: string;
	readonly title: string;
	/** The user who requested the report, charged for its AI usage. */
	readonly userId: string;
	readonly workspaceId: string;
}

/** Status a report moves through. */
export type ReportStatus = (typeof reports.status.enumValues)[number];

/** The content every report starts from; version 1's operations build the report from it. */
const EMPTY_REPORT: ReportDocument = { blocks: [], title: '' };

/** Loads a report, or `null` when it no longer exists. */
export async function loadReport(reportId: string): Promise<ReportRecord | null> {
	const [row] = await db
		.select({ currentVersionId: reports.currentVersionId, id: reports.id, title: reports.title, userId: reports.createdBy, workspaceId: reports.workspaceId })
		.from(reports)
		.where(eq(reports.id, reportId))
		.limit(1);
	return row ?? null;
}

export async function setReportStatus(reportId: string, status: ReportStatus): Promise<void> {
	await db.update(reports).set({ status }).where(eq(reports.id, reportId));
}

/**
 * Saves generated content as version 1 (`ai_generate`), makes it the current
 * version and marks the report `ready`, in one transaction. A retry that finds
 * version 1 already stored reuses it.
 *
 * @returns The id of version 1.
 */
export async function saveFirstVersion(report: ReportRecord, content: ReportDocument): Promise<string> {
	return await db.transaction(async tx => {
		const [inserted] = await tx
			.insert(reportVersions)
			.values({ content, createdBy: report.userId, operations: diffReports(EMPTY_REPORT, content), origin: 'ai_generate', reportId: report.id, version: 1 })
			.onConflictDoNothing({ target: [reportVersions.reportId, reportVersions.version] })
			.returning({ id: reportVersions.id });
		const versionId =
			inserted?.id ??
			(
				await tx
					.select({ id: reportVersions.id })
					.from(reportVersions)
					.where(and(eq(reportVersions.reportId, report.id), eq(reportVersions.version, 1)))
					.limit(1)
			)[0]?.id;
		if (!versionId) throw new Error(`Version 1 of report ${report.id} could not be stored.`);
		await tx.update(reports).set({ currentVersionId: versionId, status: 'ready' }).where(eq(reports.id, report.id));
		return versionId;
	});
}

/** What the export task needs about a version. */
export interface VersionRecord {
	readonly content: ReportDocument;
	readonly id: string;
	readonly reportId: string;
	/** S3 key of the PDF; `null` until it is exported. */
	readonly storageKey: string | null;
	readonly workspaceId: string;
}

/** Loads a version with its report's workspace, or `null` when it no longer exists. */
export async function loadVersion(versionId: string): Promise<VersionRecord | null> {
	const [row] = await db
		.select({ content: reportVersions.content, id: reportVersions.id, reportId: reportVersions.reportId, storageKey: reportVersions.storageKey, workspaceId: reports.workspaceId })
		.from(reportVersions)
		.innerJoin(reports, eq(reports.id, reportVersions.reportId))
		.where(eq(reportVersions.id, versionId))
		.limit(1);
	return row ?? null;
}

/** Saves the S3 key of a version's PDF. */
export async function saveVersionFile(versionId: string, storageKey: string): Promise<void> {
	await db.update(reportVersions).set({ storageKey }).where(eq(reportVersions.id, versionId));
}
