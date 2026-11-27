/**
 * Retrying a document whose processing failed, instead of deleting it and
 * uploading the file again: the stored file is processed from the start.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { checkQuota } from '@paperly/billing';
import { db } from '@paperly/database';
import { documents } from '@paperly/database/schema';
import { and, eq } from 'drizzle-orm';
import { attempt, type DocumentResult, failure, fromBilling, success } from '../errors';
import { findDocument } from '../shared/find-document';
import { triggerIngestion } from '../shared/ingestion';

/** A document whose processing started again. */
export interface RetriedDocument {
	readonly id: string;
	/** The new `ingest-document` run, to follow it instead of the failed one that has the same tag. */
	readonly runId: string;
	readonly status: 'processing';
}

/**
 * Starts the processing of a `failed` document again. The quota is checked
 * like the first time, except the document count, which already includes it:
 * the credits, and the pages once the failed run had read them. The document
 * moves to `processing` before the run is triggered, so two retries at once
 * start one run.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:write')`.
 * @param documentId - The failed document.
 * @returns The document's new status, `not_retryable` if it is not `failed`, `quota_exceeded`, `not_found`, or a `*_error`.
 */
export async function retryDocument(access: WorkspaceAccess, documentId: string): Promise<DocumentResult<RetriedDocument>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;
	const { id, status, unitCount } = document.data;
	if (status !== 'failed') return notRetryable();

	const quota = await checkQuota(access.userId, { kind: 'process_document', pages: unitCount ?? 0 });
	if (!quota.ok) return fromBilling(quota.error);

	const claimed = await setStatus(id, 'failed', 'processing');
	if (!claimed.ok) return claimed;
	if (!claimed.data) return notRetryable();

	const triggered = await triggerIngestion(access.userId, id, { reset: true });
	if (!triggered.ok) {
		// Back to `failed`, so the user can retry again.
		await setStatus(id, 'processing', 'failed');
		return triggered;
	}
	return success({ id, runId: triggered.data, status: 'processing' });
}

/** Moves the document from `from` to `to`; `false` when it was not in `from`. */
async function setStatus(documentId: string, from: 'failed' | 'processing', to: 'failed' | 'processing'): Promise<DocumentResult<boolean>> {
	const rows = await attempt('database_error', 'Could not update the document status.', () =>
		db
			.update(documents)
			.set({ status: to })
			.where(and(eq(documents.id, documentId), eq(documents.status, from)))
			.returning({ id: documents.id })
	);
	return rows.ok ? success(rows.data.length > 0) : rows;
}

function notRetryable() {
	return failure('not_retryable', 'Only a document whose processing failed can be retried.');
}
