/**
 * Documents of a workspace: sign the browser upload, confirm it (starting
 * `ingest-document`), list, sign the original's URL for the viewer, follow
 * the processing and delete. Every function expects a {@link WorkspaceAccess}
 * from `requireWorkspaceAccess` and filters by its `workspaceId`. File bytes
 * never pass through here: uploads and downloads use presigned URLs.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { checkQuota } from '@paperly/billing';
import { db } from '@paperly/database';
import { type documentStatus, documents } from '@paperly/database/schema';
import { documentUploadPrefix, type PresignedDownload, type PresignedUpload } from '@paperly/storage';
import type { CleanupTask, IngestDocumentTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks, auth as triggerAuth } from '@trigger.dev/sdk';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { fromBillingError, fromStorageError } from '../envelope/convert';
import { type ApiResponse, apiFailure, apiSuccess } from '../envelope/envelope';
import { attempt, getStorage } from '../shared/services';
import { DOCUMENT_CONTENT_TYPES, type SignUploadBody } from './schemas';

/** Where a document is in the upload and processing pipeline. */
export type DocumentStatus = (typeof documentStatus.enumValues)[number];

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

/** A signed upload: POST the file to `upload`, then confirm `documentId`. */
export interface DocumentUpload {
	readonly documentId: string;
	readonly upload: PresignedUpload;
}

/** A Trigger.dev token that reads the processing runs of one document. */
export interface DocumentProgressToken {
	/** The tag of the document's `ingest-document` run, e.g. for `useRealtimeRunsWithTag`. Its metadata `stage` tracks the whole pipeline. */
	readonly tag: string;
	readonly token: string;
}

/** How long a progress token can be used. */
const PROGRESS_TOKEN_TTL = '1h';

const summaryColumns = {
	contentType: documents.contentType,
	createdAt: documents.createdAt,
	id: documents.id,
	name: documents.name,
	sizeBytes: documents.sizeBytes,
	status: documents.status,
	unitCount: documents.unitCount,
};

const documentIdSchema = z.uuid();

/**
 * The tag of a document's `ingest-document` run.
 *
 * @param documentId - The document.
 */
export function documentRunTag(documentId: string): string {
	return `document:${documentId}`;
}

/**
 * Signs the browser upload of a new document, if the plan allows its size and
 * one more document. The row is created as `uploading`; S3 enforces the content
 * type and the exact size.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:write')`.
 * @param file - The validated file name, content type and size.
 * @returns The document id and the form to POST, or `quota_exceeded`.
 */
export async function signDocumentUpload(access: WorkspaceAccess, file: SignUploadBody): Promise<ApiResponse<DocumentUpload>> {
	const quota = await checkQuota(access.userId, { kind: 'upload_document', sizeBytes: file.sizeBytes, workspaceId: access.workspaceId });
	if (!quota.ok) return fromBillingError(quota.error);

	const storage = getStorage();
	if (!storage.ok) return storage;
	const documentId = crypto.randomUUID();
	const prefix = documentUploadPrefix({ documentId, workspaceId: access.workspaceId });
	if (!prefix.ok) return fromStorageError(prefix.error);

	const upload = await storage.data.createUpload({
		allowedContentTypes: [...DOCUMENT_CONTENT_TYPES],
		contentType: file.contentType,
		filename: file.name,
		prefix: prefix.data,
		size: file.sizeBytes,
		visibility: 'private',
	});
	if (!upload.ok) return fromStorageError(upload.error);

	const created = await attempt('Could not create the document.', () =>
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
	return apiSuccess({ documentId, upload: upload.data });
}

/**
 * Confirms that a document's file was uploaded and starts `ingest-document`.
 * The stored object must exist with the declared size. Confirming a document
 * that already left `uploading` changes nothing and returns its status.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:write')`.
 * @param documentId - The document from {@link signDocumentUpload}.
 * @returns The document's status, `validation_error` when the file is missing, or `not_found`.
 */
export async function confirmDocumentUpload(access: WorkspaceAccess, documentId: string): Promise<ApiResponse<{ readonly id: string; readonly status: DocumentStatus }>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;
	const { id, sizeBytes, status, storageKey } = document.data;
	if (status !== 'uploading') return apiSuccess({ id, status });

	const storage = getStorage();
	if (!storage.ok) return storage;
	const stored = await storage.data.head(storageKey);
	if (!stored.ok) {
		if (stored.error.code === 'not_found') return apiFailure('validation_error', 'The file has not been uploaded yet.');
		return fromStorageError(stored.error);
	}
	if (stored.data.size !== sizeBytes) return apiFailure('validation_error', 'The uploaded file does not match the signed upload.');

	const triggered = await attempt('Could not trigger the document ingestion.', async () =>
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

	const updated = await attempt('Could not update the document status.', () =>
		db
			.update(documents)
			.set({ status: 'processing' })
			.where(and(eq(documents.id, id), eq(documents.status, 'uploading')))
	);
	if (!updated.ok) return updated;
	return apiSuccess({ id, status: 'processing' });
}

/**
 * The documents of the workspace, newest first.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 */
export async function listDocuments(access: WorkspaceAccess): Promise<ApiResponse<readonly DocumentSummary[]>> {
	return await attempt('Could not list documents.', () => db.select(summaryColumns).from(documents).where(eq(documents.workspaceId, access.workspaceId)).orderBy(desc(documents.createdAt)));
}

/**
 * Signs a temporary URL of the original file, the source of the viewer.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 * @param documentId - The document.
 * @returns The URL, or `not_found` when the document is not in the workspace or its file was never confirmed.
 */
export async function getDocumentUrl(access: WorkspaceAccess, documentId: string): Promise<ApiResponse<PresignedDownload>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;
	if (document.data.status === 'uploading') return apiFailure('not_found', 'Document not found.');

	const storage = getStorage();
	if (!storage.ok) return storage;
	const download = await storage.data.createDownload({ disposition: 'inline', filename: document.data.name, key: document.data.storageKey });
	return download.ok ? apiSuccess(download.data) : fromStorageError(download.error);
}

/**
 * Creates a read-only Trigger.dev token for the document's processing runs.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 * @param documentId - The document.
 */
export async function createDocumentProgressToken(access: WorkspaceAccess, documentId: string): Promise<ApiResponse<DocumentProgressToken>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;

	const tag = documentRunTag(document.data.id);
	const token = await attempt('Could not create the progress token.', () => triggerAuth.createPublicToken({ expirationTime: PROGRESS_TOKEN_TTL, scopes: { read: { tags: [tag] } } }));
	if (!token.ok) return token;
	return apiSuccess({ tag, token: token.data });
}

/**
 * Deletes a document: triggers `cleanup` for its S3 objects, then deletes its
 * row (cascading to units, blocks and chunks). If `cleanup` cannot be
 * triggered, nothing is deleted.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:write')`.
 * @param documentId - The document.
 */
export async function deleteDocument(access: WorkspaceAccess, documentId: string): Promise<ApiResponse<{ readonly id: string }>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;
	const { id } = document.data;

	const triggered = await attempt('Could not trigger the document cleanup.', async () =>
		tasks.trigger<CleanupTask>('cleanup', { documentId: id, workspaceId: access.workspaceId }, { idempotencyKey: await idempotencyKeys.create(`cleanup-document-${id}`, { scope: 'global' }) })
	);
	if (!triggered.ok) return triggered;

	const deleted = await attempt('Could not delete the document.', () => db.delete(documents).where(and(eq(documents.id, id), eq(documents.workspaceId, access.workspaceId))));
	if (!deleted.ok) return deleted;
	return apiSuccess({ id });
}

/**
 * Whether a string is a valid document id. Malformed ids are answered like
 * missing documents (404) instead of reaching the database.
 *
 * @param documentId - The id from the request.
 */
export function isDocumentId(documentId: string): boolean {
	return documentIdSchema.safeParse(documentId).success;
}

/** The columns of a document the functions above need. */
interface DocumentRow {
	readonly id: string;
	readonly name: string;
	readonly sizeBytes: number;
	readonly status: DocumentStatus;
	readonly storageKey: string;
}

/** Loads a document of the workspace, or `not_found`. */
async function findDocument(access: WorkspaceAccess, documentId: string): Promise<ApiResponse<DocumentRow>> {
	if (!isDocumentId(documentId)) return apiFailure('not_found', 'Document not found.');
	const rows = await attempt('Could not load the document.', () =>
		db
			.select({ id: documents.id, name: documents.name, sizeBytes: documents.sizeBytes, status: documents.status, storageKey: documents.storageKey })
			.from(documents)
			.where(and(eq(documents.id, documentId), eq(documents.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [document] = rows.data;
	return document ? apiSuccess(document) : apiFailure('not_found', 'Document not found.');
}
