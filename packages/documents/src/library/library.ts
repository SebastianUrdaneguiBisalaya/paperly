/**
 * The documents of a workspace: list, sign the original's URL for the viewer
 * and delete. Every function filters by the `workspaceId` of its access.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { afterCursor, countOf, cursorTimestamp, escapeLike, type Page, toPage } from '@paperly/database/pagination';
import { documents, notAbandoned } from '@paperly/database/schema';
import type { PresignedDownload } from '@paperly/storage';
import type { CleanupTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks } from '@trigger.dev/sdk';
import { and, count, desc, eq, ilike } from 'drizzle-orm';
import { attempt, type DocumentResult, failure, fromStorage, success } from '../errors';
import { type DocumentStatus, findDocument } from '../shared/find-document';
import { getStorage } from '../shared/storage';
import type { ListDocumentsQuery } from './schemas';

/** A document as listed in its workspace. */
export interface DocumentSummary {
	readonly contentType: string;
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly sizeBytes: number;
	readonly status: DocumentStatus;
	/** A temporary URL of the first page's preview (WebP); `null` until it is rendered, or when it could not be. */
	readonly thumbnailUrl: string | null;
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
	thumbnailKey: documents.thumbnailKey,
	unitCount: documents.unitCount,
};

/**
 * One page of the documents of the workspace, newest first, each with a
 * signed URL of its thumbnail. Stable while new documents are added: the
 * cursor points at the last row seen.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 * @param query - The page (`cursor`, `limit`) and the optional name filter `q`.
 */
export async function listDocuments(access: WorkspaceAccess, query: ListDocumentsQuery): Promise<DocumentResult<Page<DocumentSummary>>> {
	const page = await attempt('database_error', 'Could not list documents.', async () => {
		// Abandoned uploads are left out, as the plan's document limit leaves them out: `total` is what counts toward it.
		const filters = and(eq(documents.workspaceId, access.workspaceId), notAbandoned(), query.q ? ilike(documents.name, `%${escapeLike(query.q)}%`) : undefined);
		const [rows, counted] = await Promise.all([
			db
				.select({ ...summaryColumns, cursorAt: cursorTimestamp(documents.createdAt) })
				.from(documents)
				.where(and(filters, query.cursor ? afterCursor(documents.createdAt, documents.id, query.cursor) : undefined))
				.orderBy(desc(documents.createdAt), desc(documents.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(documents).where(filters),
		]);
		return toPage(rows, query.limit, countOf(counted));
	});
	if (!page.ok) return page;
	const urls = await thumbnailUrls(page.data.items.flatMap(item => (item.thumbnailKey ? [item.thumbnailKey] : [])));
	return success({ ...page.data, items: page.data.items.map(({ thumbnailKey, ...item }) => ({ ...item, thumbnailUrl: thumbnailKey ? (urls.get(thumbnailKey) ?? null) : null })) });
}

/**
 * Signs the thumbnails of a page in one call (signing makes no request).
 * Best effort: if signing fails, the documents are listed without them.
 */
async function thumbnailUrls(keys: readonly string[]): Promise<ReadonlyMap<string, string>> {
	if (keys.length === 0) return new Map();
	const storage = getStorage();
	const signed = storage.ok ? await storage.data.createDownloads(keys.map(key => ({ key }))) : storage;
	if (!signed.ok) {
		console.error('[documents] Could not sign the thumbnails.', signed.error);
		return new Map();
	}
	// Signed in the same order as the keys.
	return new Map(
		keys.flatMap((key, index) => {
			const url = signed.data[index]?.url;
			return url ? [[key, url] as const] : [];
		})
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
