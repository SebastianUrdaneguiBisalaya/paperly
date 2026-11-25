/**
 * Database access of the report task. Helpers throw on failure so the task
 * attempt fails and Trigger.dev retries it.
 *
 * @module
 */

import { db } from '@paperly/database';
import { reports } from '@paperly/database/schema';
import { type ReportContent, reportContentSchema } from '@paperly/report';
import { eq } from 'drizzle-orm';

/** What the task needs about a report. */
export interface ReportRecord {
	/** The content saved by a previous attempt, or `null` when not generated yet. */
	readonly content: ReportContent | null;
	readonly id: string;
	readonly title: string;
	/** The user who requested the report, charged for its AI usage. */
	readonly userId: string;
	readonly workspaceId: string;
}

/** Status a report moves through. */
export type ReportStatus = (typeof reports.status.enumValues)[number];

/** Loads a report, or `null` when it no longer exists. Stored content that fails validation counts as not generated. */
export async function loadReport(reportId: string): Promise<ReportRecord | null> {
	const [row] = await db
		.select({ content: reports.content, id: reports.id, title: reports.title, userId: reports.createdBy, workspaceId: reports.workspaceId })
		.from(reports)
		.where(eq(reports.id, reportId))
		.limit(1);
	if (!row) return null;
	const content = reportContentSchema.safeParse(row.content);
	return { ...row, content: content.success ? content.data : null };
}

export async function setReportStatus(reportId: string, status: ReportStatus): Promise<void> {
	await db.update(reports).set({ status }).where(eq(reports.id, reportId));
}

/** Saves the generated content and moves the report to `rendering`. */
export async function saveReportContent(reportId: string, content: ReportContent): Promise<void> {
	await db.update(reports).set({ content, status: 'rendering' }).where(eq(reports.id, reportId));
}

/** Saves the PDF's S3 key and marks the report `ready`. */
export async function saveReportFile(reportId: string, storageKey: string): Promise<void> {
	await db.update(reports).set({ status: 'ready', storageKey }).where(eq(reports.id, reportId));
}
