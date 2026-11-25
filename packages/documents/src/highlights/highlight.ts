/**
 * Citation highlights: where the cited blocks are on the original document,
 * so the viewer can draw them. Scanned pages have no positions, so their
 * blocks fall back to the cited text.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { documentBlocks, documents } from '@paperly/database/schema';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { attempt, type DocumentResult, failure, success } from '../errors';
import { isDocumentId } from '../shared/find-document';
import { type CitationHighlight, toHighlight } from './to-highlight';

/**
 * Loads the highlight of a citation of a document in the workspace.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 * @param documentId - The cited document.
 * @param blockIds - The cited block ids.
 * @returns The highlight, `not_found` when the document is not in the workspace or no block exists, or a `database_error`.
 */
export async function getCitationHighlight(access: WorkspaceAccess, documentId: string, blockIds: readonly string[]): Promise<DocumentResult<CitationHighlight>> {
	if (!isDocumentId(documentId)) return failure('not_found', 'Citation not found.');
	const rows = await attempt('database_error', 'Could not load the cited blocks.', () =>
		db
			.select({ content: documentBlocks.content })
			.from(documentBlocks)
			.innerJoin(documents, eq(documents.id, documentBlocks.documentId))
			.where(and(eq(documents.workspaceId, access.workspaceId), eq(documentBlocks.documentId, documentId), inArray(documentBlocks.blockId, [...blockIds])))
			.orderBy(asc(documentBlocks.page), asc(documentBlocks.position))
	);
	if (!rows.ok) return rows;

	const highlight = toHighlight(rows.data.map(row => row.content));
	return highlight ? success(highlight) : failure('not_found', 'Citation not found.');
}
