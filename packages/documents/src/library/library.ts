/**
 * The documents of a workspace: list, sign the original's URL for the viewer
 * and delete. Every function filters by the `workspaceId` of its access.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { documents } from '@paperly/database/schema';
import type { PresignedDownload } from '@paperly/storage';
import type { CleanupTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks } from '@trigger.dev/sdk';
import { and, desc, eq } from 'drizzle-orm';
import { attempt, type DocumentResult, failure, fromStorage, success } from '../errors';
import { type DocumentStatus, findDocument } from '../shared/find-document';
import { getStorage } from '../shared/storage';

/** A document as listed in its workspace. */
export interface DocumentSummary {
	readonly contentType: string;
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly sizeBytes: number;
	readonly status: DocumentStatus;
	/** Pages; `null` until the file has been read. */
	readonly unitCount: number | null;
}

const summaryColumns = {
	contentType: documents.contentType,
	createdAt: documents.createdAt,
	id: documents.id,
	name: documents.name,
	sizeBytes: documents.sizeBytes,
	status: documents.status,
	unitCount: documents.unitCount,
};

/**
 * The documents of the workspace, newest first.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 */
export async function listDocuments(access: WorkspaceAccess): Promise<DocumentResult<readonly DocumentSummary[]>> {
	return await attempt('database_error', 'Could not list documents.', () =>
		db.select(summaryColumns).from(documents).where(eq(documents.workspaceId, access.workspaceId)).orderBy(desc(documents.createdAt))
	);
}

/**
 * Signs a temporary URL of the original file, the source of the viewer.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 * @param documentId - The document.
 * @returns The URL, or `not_found` when the document is not in the workspace or its file was never confirmed.
 */
export async function getDocumentUrl(access: WorkspaceAccess, documentId: string): Promise<DocumentResult<PresignedDownload>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;
	if (document.data.status === 'uploading') return failure('not_found', 'Document not found.');

	const storage = getStorage();
	if (!storage.ok) return storage;
	const download = await storage.data.createDownload({ disposition: 'inline', filename: document.data.name, key: document.data.storageKey });
	return download.ok ? success(download.data) : fromStorage(download.error);
}

/**
 * Deletes a document: triggers `cleanup` for its S3 objects, then deletes its
 * row (cascading to units, blocks and chunks). If `cleanup` cannot be
 * triggered, nothing is deleted.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:write')`.
 * @param documentId - The document.
 */
export async function deleteDocument(access: WorkspaceAccess, documentId: string): Promise<DocumentResult<{ readonly id: string }>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;
	const { id } = document.data;

	const triggered = await attempt('task_error', 'Could not trigger the document cleanup.', async () =>
		tasks.trigger<CleanupTask>('cleanup', { documentId: id, workspaceId: access.workspaceId }, { idempotencyKey: await idempotencyKeys.create(`cleanup-document-${id}`, { scope: 'global' }) })
	);
	if (!triggered.ok) return triggered;

	const deleted = await attempt('database_error', 'Could not delete the document.', () => db.delete(documents).where(and(eq(documents.id, id), eq(documents.workspaceId, access.workspaceId))));
	if (!deleted.ok) return deleted;
	return success({ id });
}
