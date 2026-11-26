/**
 * Database access of the report task. Helpers throw on failure so the task
 * attempt fails and Trigger.dev retries it.
 *
 * @module
 */

import { db } from '@paperly/database';
import { chunks, documents, messageCitations, messages, reportRevisions, reports, reportVersions } from '@paperly/database/schema';
import type { ConversationMessage, ReportSource, VersionLogEntry } from '@paperly/report';
import { type AiOperation, applyReportOperations, diffReports, type ReportDocument } from '@paperly/report-blocks';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';

/** What the task needs about a report. */
export interface ReportRecord {
	/** The conversation the report was asked from; `null` otherwise. */
	readonly conversationId: string | null;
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
		.select({
			conversationId: reports.conversationId,
			currentVersionId: reports.currentVersionId,
			id: reports.id,
			title: reports.title,
			userId: reports.createdBy,
			workspaceId: reports.workspaceId,
		})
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

/** Versions shown to the revision model as the version log. */
const VERSION_LOG_SIZE = 5;

/** What the revision task needs about a revision request. */
export interface RevisionRecord {
	/** The content of the version the instruction applies to. */
	readonly baseContent: ReportDocument;
	readonly baseVersionId: string;
	readonly id: string;
	readonly instruction: string;
	readonly reportId: string;
	readonly selection: readonly string[];
	readonly source: (typeof reportRevisions.source.enumValues)[number];
	readonly status: (typeof reportRevisions.status.enumValues)[number];
	/** The user who asked, charged for the AI usage and author of the version. */
	readonly userId: string;
	readonly workspaceId: string;
}

/** Loads a revision with its report and base version, or `null` when it no longer exists. */
export async function loadRevision(revisionId: string): Promise<RevisionRecord | null> {
	const [row] = await db
		.select({
			baseContent: reportVersions.content,
			baseVersionId: reportRevisions.baseVersionId,
			id: reportRevisions.id,
			instruction: reportRevisions.instruction,
			reportId: reportRevisions.reportId,
			selection: reportRevisions.selection,
			source: reportRevisions.source,
			status: reportRevisions.status,
			userId: reportRevisions.createdBy,
			workspaceId: reports.workspaceId,
		})
		.from(reportRevisions)
		.innerJoin(reports, eq(reports.id, reportRevisions.reportId))
		.innerJoin(reportVersions, eq(reportVersions.id, reportRevisions.baseVersionId))
		.where(eq(reportRevisions.id, revisionId))
		.limit(1);
	return row ?? null;
}

/** The most recent versions of a report, newest first. */
export async function loadVersionLog(reportId: string): Promise<readonly VersionLogEntry[]> {
	return await db
		.select({ message: reportVersions.message, operations: reportVersions.operations, origin: reportVersions.origin, version: reportVersions.version })
		.from(reportVersions)
		.where(eq(reportVersions.reportId, reportId))
		.orderBy(desc(reportVersions.version))
		.limit(VERSION_LOG_SIZE);
}

/** Stores the validated operations of an editor revision, which now awaits accept or reject. */
export async function saveRevisionOperations(revisionId: string, operations: readonly AiOperation[]): Promise<void> {
	await db.update(reportRevisions).set({ operations, status: 'ready' }).where(eq(reportRevisions.id, revisionId));
}

/** Marks a revision `failed` with a message safe to show, unless it already finished. */
export async function failRevision(revisionId: string, error: string): Promise<void> {
	await db
		.update(reportRevisions)
		.set({ error, status: 'failed' })
		.where(and(eq(reportRevisions.id, revisionId), eq(reportRevisions.status, 'generating')));
}

/**
 * Commits a chat revision as an `ai_revise` version on top of its base
 * version, with the report row locked, and marks it `applied`.
 *
 * @returns The new version id, or `null` when the report changed since the
 * revision was requested (nothing is created).
 */
export async function commitRevision(revision: RevisionRecord, operations: readonly AiOperation[]): Promise<string | null> {
	return await db.transaction(async tx => {
		const [report] = await tx.select({ currentVersionId: reports.currentVersionId }).from(reports).where(eq(reports.id, revision.reportId)).for('update');
		if (report?.currentVersionId !== revision.baseVersionId) return null;
		const [base] = await tx.select({ version: reportVersions.version }).from(reportVersions).where(eq(reportVersions.id, revision.baseVersionId)).limit(1);
		const content = applyReportOperations(revision.baseContent, operations);
		if (!base || !content.ok) throw new Error(`Revision ${revision.id} cannot be applied to its base version.`);

		const [version] = await tx
			.insert(reportVersions)
			.values({
				content: content.data,
				createdBy: revision.userId,
				message: revision.instruction,
				operations,
				origin: 'ai_revise',
				parentVersionId: revision.baseVersionId,
				reportId: revision.reportId,
				version: base.version + 1,
			})
			.returning({ id: reportVersions.id });
		if (!version) throw new Error('The version insert returned no row.');
		await tx.update(reports).set({ currentVersionId: version.id }).where(eq(reports.id, revision.reportId));
		await tx.update(reportRevisions).set({ operations, status: 'applied', versionId: version.id }).where(eq(reportRevisions.id, revision.id));
		return version.id;
	});
}

/** Messages of a conversation read for a report. */
const CONVERSATION_MESSAGES = 40;

/** What a report asked from the chat is written from. */
export interface ConversationContext {
	/** The chunks the answers cited, in order of first citation. */
	readonly cited: readonly ReportSource[];
	/** The last messages, oldest first. */
	readonly messages: readonly ConversationMessage[];
}

/** Loads the last messages of a conversation and the chunks they cite. */
export async function loadConversationContext(conversationId: string): Promise<ConversationContext> {
	const recent = await db
		.select({ content: messages.content, createdAt: messages.createdAt, id: messages.id, role: messages.role })
		.from(messages)
		.where(eq(messages.conversationId, conversationId))
		.orderBy(desc(messages.createdAt), desc(messages.id))
		.limit(CONVERSATION_MESSAGES);
	const ordered = [...recent].reverse();
	if (ordered.length === 0) return { cited: [], messages: [] };

	const rows = await db
		.select({ blockIds: chunks.blockIds, chunkId: chunks.id, content: chunks.content, documentId: chunks.documentId, documentName: documents.name, page: chunks.page })
		.from(messageCitations)
		.innerJoin(messages, eq(messages.id, messageCitations.messageId))
		.innerJoin(chunks, eq(chunks.id, messageCitations.chunkId))
		.innerJoin(documents, eq(documents.id, chunks.documentId))
		.where(
			inArray(
				messageCitations.messageId,
				ordered.map(message => message.id)
			)
		)
		.orderBy(asc(messages.createdAt), asc(messages.id), asc(messageCitations.position));
	const cited = new Map<string, ReportSource>();
	for (const row of rows) {
		if (!cited.has(row.chunkId)) cited.set(row.chunkId, { citation: { blockIds: row.blockIds, documentId: row.documentId, documentName: row.documentName, page: row.page }, content: row.content });
	}
	return { cited: [...cited.values()], messages: ordered.map(({ content, role }) => ({ content, role })) };
}
