/**
 * Browser uploads of documents: sign the presigned PUT, then confirm the
 * stored file and start `ingest-document`. File bytes never pass through here.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { checkQuota } from '@paperly/billing';
import { db } from '@paperly/database';
import { ABANDONED_UPLOAD_AFTER_MS, documents } from '@paperly/database/schema';
import { documentUploadPrefix, type PresignedUpload } from '@paperly/storage';
import type { IngestDocumentTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks } from '@trigger.dev/sdk';
import { and, eq } from 'drizzle-orm';
import { attempt, type DocumentResult, failure, fromBilling, fromStorage, success } from '../errors';
import { documentRunTag } from '../progress/progress';
import { type DocumentStatus, findDocument } from '../shared/find-document';
import { getStorage } from '../shared/storage';
import { DOCUMENT_CONTENT_TYPES, type SignUploadBody } from './schemas';

/** A signed upload: PUT the file to `upload.url` with `upload.headers`, then confirm `documentId`. */
export interface DocumentUpload {
	readonly documentId: string;
	readonly upload: PresignedUpload;
}

/** A document's status after confirming its upload. */
export interface ConfirmedUpload {
	readonly id: string;
	readonly status: DocumentStatus;
}

/**
 * Signs the browser upload of a new document, if the plan allows its size and
 * one more document. The row is created as `uploading`; S3 enforces the content
 * type and the exact size.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:write')`.
 * @param file - The validated file name, content type and size.
 * @returns The document id and the upload to PUT, `quota_exceeded`, or a `*_error`.
 */
export async function signDocumentUpload(access: WorkspaceAccess, file: SignUploadBody): Promise<DocumentResult<DocumentUpload>> {
	const quota = await checkQuota(access.userId, { kind: 'upload_document', sizeBytes: file.sizeBytes, workspaceId: access.workspaceId });
	if (!quota.ok) return fromBilling(quota.error);

	const storage = getStorage();
	if (!storage.ok) return storage;
	const documentId = crypto.randomUUID();
	const prefix = documentUploadPrefix({ documentId, workspaceId: access.workspaceId });
	if (!prefix.ok) return fromStorage(prefix.error);

	const upload = await storage.data.createUpload({
		allowedContentTypes: [...DOCUMENT_CONTENT_TYPES],
		contentType: file.contentType,
		filename: file.name,
		prefix: prefix.data,
		size: file.sizeBytes,
		visibility: 'private',
	});
	if (!upload.ok) return fromStorage(upload.error);

	const created = await attempt('database_error', 'Could not create the document.', () =>
		db.insert(documents).values({
			contentType: file.contentType,
			id: documentId,
			name: file.name,
			sizeBytes: file.sizeBytes,
			storageKey: upload.data.key,
			workspaceId: access.workspaceId,
		})
	);
	if (!created.ok) return created;
	return success({ documentId, upload: upload.data });
}

/**
 * Confirms that a document's file was uploaded and starts `ingest-document`.
 * The stored object must exist with the declared size. Confirming a document
 * that already left `uploading` changes nothing and returns its status; an
 * abandoned upload (older than `ABANDONED_UPLOAD_AFTER_MS`) cannot be confirmed.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:write')`.
 * @param documentId - The document from {@link signDocumentUpload}.
 * @returns The document's status, `upload_missing`, `not_found`, or a `*_error`.
 */
export async function confirmDocumentUpload(access: WorkspaceAccess, documentId: string): Promise<DocumentResult<ConfirmedUpload>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;
	const { createdAt, id, sizeBytes, status, storageKey } = document.data;
	if (status !== 'uploading') return success({ id, status });
	if (Date.now() - createdAt.getTime() > ABANDONED_UPLOAD_AFTER_MS) return failure('upload_missing', 'The upload expired. Upload the file again.');

	const storage = getStorage();
	if (!storage.ok) return storage;
	const stored = await storage.data.head(storageKey);
	if (!stored.ok) {
		if (stored.error.code === 'not_found') return failure('upload_missing', 'The file has not been uploaded yet.');
		return fromStorage(stored.error);
	}
	if (stored.data.size !== sizeBytes) return failure('upload_missing', 'The uploaded file does not match the signed upload.');

	const triggered = await attempt('task_error', 'Could not trigger the document ingestion.', async () =>
		tasks.trigger<IngestDocumentTask>(
			'ingest-document',
			{ documentId: id },
			{
				concurrencyKey: access.userId,
				idempotencyKey: await idempotencyKeys.create(`ingest-${id}`, { scope: 'global' }),
				tags: [documentRunTag(id)],
			}
		)
	);
	if (!triggered.ok) return triggered;

	const updated = await attempt('database_error', 'Could not update the document status.', () =>
		db
			.update(documents)
			.set({ status: 'processing' })
			.where(and(eq(documents.id, id), eq(documents.status, 'uploading')))
	);
	if (!updated.ok) return updated;
	return success({ id, status: 'processing' });
}
