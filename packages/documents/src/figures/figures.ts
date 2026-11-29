/**
 * The figures of a page with their position, so the viewer can make them
 * clickable to ask the chat about one.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import type { BoundingBox } from '@paperly/blocks';
import { db } from '@paperly/database';
import { documentBlocks, documents } from '@paperly/database/schema';
import { and, asc, eq } from 'drizzle-orm';
import { attempt, type DocumentResult, failure, success } from '../errors';
import { isDocumentId } from '../shared/find-document';

/** A figure of a page and where it is. */
export interface PageFigure {
	/** `[x1, y1, x2, y2]` in PDF points, origin at the bottom-left of the page. */
	readonly bbox: BoundingBox;
	readonly blockId: string;
}

/**
 * The figures of a page of a document in the workspace that have a position
 * (digital pages; scanned ones have none).
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 * @param documentId - The document.
 * @param page - The page, from 1.
 * @returns The figures in reading order (possibly none), `not_found` when the document is not in the workspace, or a `database_error`.
 */
export async function listPageFigures(access: WorkspaceAccess, documentId: string, page: number): Promise<DocumentResult<readonly PageFigure[]>> {
	if (!isDocumentId(documentId)) return failure('not_found', 'Document not found.');
	const owned = await attempt('database_error', 'Could not load the document.', () =>
		db
			.select({ id: documents.id })
			.from(documents)
			.where(and(eq(documents.id, documentId), eq(documents.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!owned.ok) return owned;
	if (owned.data.length === 0) return failure('not_found', 'Document not found.');

	const rows = await attempt('database_error', 'Could not load the figures.', () =>
		db
			.select({ content: documentBlocks.content })
			.from(documentBlocks)
			.where(and(eq(documentBlocks.documentId, documentId), eq(documentBlocks.page, page)))
			.orderBy(asc(documentBlocks.position))
	);
	if (!rows.ok) return rows;
	return success(rows.data.flatMap(({ content }) => (content.type === 'figure' && content.bbox ? [{ bbox: content.bbox, blockId: content.id }] : [])));
}
