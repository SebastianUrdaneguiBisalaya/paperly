/**
 * AI revisions of a report. A revision stores the instruction and triggers
 * `revise-report`, whose operations stream to the client. A revision, from
 * the editor or the chat, is saved only when the user accepts it. Every
 * function expects a {@link WorkspaceAccess} from `requireWorkspaceAccess`
 * and filters by its `workspaceId`.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { checkQuota } from '@paperly/billing';
import { db } from '@paperly/database';
import { type reportRevisionSource, reportRevisions, reports, reportVersions } from '@paperly/database/schema';
import type { Operation } from '@paperly/report-blocks';
import type { ReviseReportTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks, auth as triggerAuth } from '@trigger.dev/sdk';
import { and, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { attempt, failure, fromBilling, type ReportsResult, success } from '../errors';
import { planCommit } from '../versions/plan-commit';
import { inReportTransaction, insertVersion, type VersionSummary } from '../versions/versions';
import { type PendingStatus, pendingStatus } from './pending-status';
import type { RequestRevisionBody } from './schemas';

/** Where a revision was requested. */
export type RevisionSource = (typeof reportRevisionSource.enumValues)[number];

/** A started revision: read its operations from `revisionStream` with `runId` and `token`. */
export interface StartedRevision {
	readonly revisionId: string;
	/** The `revise-report` run. */
	readonly runId: string;
	/** A read-only Trigger.dev token scoped to the run. */
	readonly token: string;
}

/**
 * What a revision is asked with. `baseVersion` is the version the user sees,
 * or `null` for the current one (the chat). `documentIds` are the documents
 * its sources come from: the question's, checked by the chat; omitted, the report's.
 */
export type RevisionInput = Omit<RequestRevisionBody, 'baseVersion'> & { readonly baseVersion: number | null; readonly documentIds?: readonly string[] };

/** The latest revision on the current version: being written, awaiting accept or reject, or failed. */
export type PendingRevision = {
	/** The version it was made on: the current one. */
	readonly baseVersion: number;
	readonly baseVersionId: string;
	readonly createdAt: Date;
	readonly id: string;
	readonly instruction: string;
	readonly source: RevisionSource;
} & (
	| { readonly operations: null; readonly status: Exclude<PendingStatus, 'ready'> }
	/** `operations` apply on top of the base version. */
	| { readonly operations: readonly Operation[]; readonly status: 'ready' }
);

/** How long a revision stream token can be used. */
const REVISION_TOKEN_TTL = '1h';

const idSchema = z.uuid();

/**
 * Stores an instruction for the current version and starts `revise-report`,
 * if the user has credits left.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param reportId - The report.
 * @param body - The instruction, the selection and the version the user sees (`null` for the current one).
 * @param source - Where it was asked: `editor` (the default) or `chat`.
 * @returns The revision, its run and a token to read the stream; `conflict` when
 * `baseVersion` is not current; `quota_exceeded`; or `not_found`.
 */
export async function requestRevision(access: WorkspaceAccess, reportId: string, body: RevisionInput, source: RevisionSource = 'editor'): Promise<ReportsResult<StartedRevision>> {
	const quota = await checkQuota(access.userId, { kind: 'ai_request' });
	if (!quota.ok) return fromBilling(quota.error);

	const created = await inReportTransaction(access, reportId, async (tx, current) => {
		if (body.baseVersion !== null && body.baseVersion !== current.version) return failure('conflict', `The report changed: version ${current.version} is current. Reload it and try again.`);
		const [revision] = await tx
			.insert(reportRevisions)
			.values({
				baseVersionId: current.id,
				createdBy: access.userId,
				// Without documents of its own, the revision searches the report's.
				documentIds: body.documentIds ? [...body.documentIds] : sql`(SELECT ${reports.documentIds} FROM ${reports} WHERE ${reports.id} = ${reportId})`,
				instruction: body.instruction,
				reportId,
				selection: body.selection,
				source,
			})
			.returning({ id: reportRevisions.id });
		return revision ? success(revision.id) : failure('database_error', 'The revision insert returned no row.');
	});
	if (!created.ok) return created;
	const revisionId = created.data;

	const started = await attempt('task_error', 'Could not start the revision.', async () => {
		const handle = await tasks.trigger<ReviseReportTask>('revise-report', { revisionId }, { idempotencyKey: await idempotencyKeys.create(`revise-report-${revisionId}`, { scope: 'global' }) });
		const token = await triggerAuth.createPublicToken({ expirationTime: REVISION_TOKEN_TTL, scopes: { read: { runs: [handle.id] } } });
		return { revisionId, runId: handle.id, token };
	});
	if (!started.ok) await attempt('database_error', 'Could not delete the revision.', () => db.delete(reportRevisions).where(eq(reportRevisions.id, revisionId)));
	return started;
}

/**
 * Accepts a revision: commits its stored operations as an `ai_revise`
 * version on top of its base version, with the instruction as the message.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param reportId - The report.
 * @param revisionId - The revision.
 * @returns The new version; `conflict` when the report changed since the
 * revision was requested or the revision is not awaiting a decision; or `not_found`.
 */
export async function acceptRevision(access: WorkspaceAccess, reportId: string, revisionId: string): Promise<ReportsResult<VersionSummary>> {
	if (!idSchema.safeParse(revisionId).success) return failure('not_found', 'Revision not found.');
	return await inReportTransaction(access, reportId, async (tx, current) => {
		const [revision] = await tx
			.select({
				baseVersionId: reportRevisions.baseVersionId,
				instruction: reportRevisions.instruction,
				operations: reportRevisions.operations,
				status: reportRevisions.status,
			})
			.from(reportRevisions)
			.where(and(eq(reportRevisions.id, revisionId), eq(reportRevisions.reportId, reportId)))
			.limit(1);
		if (!revision) return failure('not_found', 'Revision not found.');
		if (revision.status !== 'ready' || !revision.operations) return failure('conflict', `The revision is ${revision.status}, not awaiting a decision.`);
		if (revision.baseVersionId !== current.id) return failure('conflict', 'The report changed since the AI wrote this revision. Ask again.');

		const planned = planCommit(current, current.version, revision.operations);
		if (!planned.ok) return planned;
		const version = await insertVersion(tx, access, reportId, planned.data, 'ai_revise', revision.instruction);
		await tx.update(reportRevisions).set({ status: 'applied', versionId: version.id }).where(eq(reportRevisions.id, revisionId));
		return success(version);
	});
}

/**
 * Rejects a revision awaiting a decision; nothing is saved.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:write')`.
 * @param reportId - The report.
 * @param revisionId - The revision.
 * @returns The revision id, `conflict` when it is not awaiting a decision, or `not_found`.
 */
export async function rejectRevision(access: WorkspaceAccess, reportId: string, revisionId: string): Promise<ReportsResult<{ readonly id: string }>> {
	if (!idSchema.safeParse(revisionId).success) return failure('not_found', 'Revision not found.');
	return await inReportTransaction(access, reportId, async tx => {
		const [revision] = await tx
			.select({ status: reportRevisions.status })
			.from(reportRevisions)
			.where(and(eq(reportRevisions.id, revisionId), eq(reportRevisions.reportId, reportId)))
			.limit(1);
		if (!revision) return failure('not_found', 'Revision not found.');
		if (revision.status !== 'ready') return failure('conflict', `The revision is ${revision.status}, not awaiting a decision.`);
		await tx.update(reportRevisions).set({ status: 'rejected' }).where(eq(reportRevisions.id, revisionId));
		return success({ id: revisionId });
	});
}

/**
 * The latest revision of a report, if it was made on the current version and
 * is being written, awaiting a decision or failed; revisions made on an older
 * version can no longer be accepted. Lets the client follow a revision
 * without its run token. A revision `generating` for longer than
 * `STALE_REVISION_MS` is reported as `failed`.
 *
 * @param access - From `requireWorkspaceAccess(..., 'reports:read')`.
 * @param reportId - The report.
 * @returns The revision, `null` when the latest one was accepted or rejected (or there is none), or `not_found` for the report.
 */
export async function getPendingRevision(access: WorkspaceAccess, reportId: string): Promise<ReportsResult<PendingRevision | null>> {
	if (!idSchema.safeParse(reportId).success) return failure('not_found', 'Report not found.');
	const rows = await attempt('database_error', 'Could not load the revision.', () =>
		Promise.all([
			db
				.select({ id: reports.id })
				.from(reports)
				.where(and(eq(reports.id, reportId), eq(reports.workspaceId, access.workspaceId)))
				.limit(1),
			db
				.select({
					baseVersion: reportVersions.version,
					baseVersionId: reportRevisions.baseVersionId,
					createdAt: reportRevisions.createdAt,
					id: reportRevisions.id,
					instruction: reportRevisions.instruction,
					operations: reportRevisions.operations,
					source: reportRevisions.source,
					status: reportRevisions.status,
				})
				.from(reportRevisions)
				.innerJoin(reports, eq(reports.id, reportRevisions.reportId))
				.innerJoin(reportVersions, eq(reportVersions.id, reportRevisions.baseVersionId))
				.where(and(eq(reportRevisions.reportId, reportId), eq(reports.workspaceId, access.workspaceId), eq(reports.currentVersionId, reportRevisions.baseVersionId)))
				.orderBy(desc(reportRevisions.createdAt))
				.limit(1),
		])
	);
	if (!rows.ok) return rows;
	const [found, pending] = rows.data;
	if (found.length === 0) return failure('not_found', 'Report not found.');
	const [revision] = pending;
	if (!revision) return success(null);
	const { operations, status, ...fields } = revision;
	const shown = pendingStatus(status, revision.createdAt, new Date());
	if (shown === null) return success(null);
	if (shown === 'ready') return success(operations ? { ...fields, operations, status: shown } : { ...fields, operations: null, status: 'failed' });
	return success({ ...fields, operations: null, status: shown });
}
