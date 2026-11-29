/**
 * Database access of the document tasks. Helpers throw on failure so the
 * task attempt fails and Trigger.dev retries it.
 *
 * @module
 */

import { type Block, blocksSchema, type FigureBlock } from '@paperly/blocks';
import { db } from '@paperly/database';
import { documentBlocks, documents, documentUnits, workspaces } from '@paperly/database/schema';
import { and, asc, eq, isNull, lt, notInArray, sql } from 'drizzle-orm';

/** What the tasks need about a document. */
export interface DocumentRecord {
	readonly contentType: string;
	readonly id: string;
	/** Hex SHA-256 of the original file; `null` until `ingest-document` computes it. */
	readonly sha256: string | null;
	readonly storageKey: string;
	/** S3 key of the first page's preview; `null` until it is rendered. */
	readonly thumbnailKey: string | null;
	/** The workspace owner, charged for the document's AI usage. */
	readonly userId: string;
	readonly workspaceId: string;
}

/** Status a document moves through while it is processed. */
export type DocumentStatus = (typeof documents.status.enumValues)[number];

/** How a unit's blocks were produced. */
export type UnitKind = (typeof documentUnits.kind.enumValues)[number];

/** Loads a document with its workspace owner, or `null` when it no longer exists. */
export async function loadDocument(documentId: string): Promise<DocumentRecord | null> {
	const [row] = await db
		.select({
			contentType: documents.contentType,
			id: documents.id,
			sha256: documents.sha256,
			storageKey: documents.storageKey,
			thumbnailKey: documents.thumbnailKey,
			userId: workspaces.ownerId,
			workspaceId: documents.workspaceId,
		})
		.from(documents)
		.innerJoin(workspaces, eq(workspaces.id, documents.workspaceId))
		.where(eq(documents.id, documentId))
		.limit(1);
	return row ?? null;
}

/** Sets the status, and the unit count when given. */
export async function setDocumentStatus(documentId: string, status: DocumentStatus, unitCount?: number): Promise<void> {
	await db
		.update(documents)
		.set(unitCount === undefined ? { status } : { status, unitCount })
		.where(eq(documents.id, documentId));
}

/** Stores the SHA-256 of the original file. */
export async function setDocumentSha256(documentId: string, sha256: string): Promise<void> {
	await db.update(documents).set({ sha256 }).where(eq(documents.id, documentId));
}

/** Processed PDFs without a thumbnail, oldest first, leaving out `skipped` (e.g. those that already failed in this run). */
export async function documentsWithoutThumbnail(skipped: readonly string[], limit: number): Promise<readonly DocumentRecord[]> {
	return await db
		.select({
			contentType: documents.contentType,
			id: documents.id,
			sha256: documents.sha256,
			storageKey: documents.storageKey,
			thumbnailKey: documents.thumbnailKey,
			userId: workspaces.ownerId,
			workspaceId: documents.workspaceId,
		})
		.from(documents)
		.innerJoin(workspaces, eq(workspaces.id, documents.workspaceId))
		.where(
			and(eq(documents.status, 'ready'), eq(documents.contentType, 'application/pdf'), isNull(documents.thumbnailKey), skipped.length > 0 ? notInArray(documents.id, [...skipped]) : undefined)
		)
		.orderBy(asc(documents.createdAt), asc(documents.id))
		.limit(limit);
}

/** Saves the S3 key of the document's thumbnail. */
export async function setDocumentThumbnail(documentId: string, thumbnailKey: string): Promise<void> {
	await db.update(documents).set({ thumbnailKey }).where(eq(documents.id, documentId));
}

/** Records how a unit was read; a retry overwrites it. */
export async function saveUnit(documentId: string, unit: number, kind: UnitKind): Promise<void> {
	await db
		.insert(documentUnits)
		.values({ documentId, kind, unit })
		.onConflictDoUpdate({ set: { kind }, target: [documentUnits.documentId, documentUnits.unit] });
}

/** The kind of a stored unit, or `null` when it was not extracted. */
export async function unitKind(documentId: string, unit: number): Promise<UnitKind | null> {
	const [row] = await db
		.select({ kind: documentUnits.kind })
		.from(documentUnits)
		.where(and(eq(documentUnits.documentId, documentId), eq(documentUnits.unit, unit)))
		.limit(1);
	return row?.kind ?? null;
}

/**
 * Replaces the blocks of one page in a transaction, so a retry never leaves
 * duplicates. Positions restart at 0 on every page. A figure without a
 * description keeps the one already stored for the same block and asset, so
 * re-extracting a page does not undo (or pay again for) its descriptions.
 */
export async function replacePageBlocks(documentId: string, page: number, blocks: readonly Block[]): Promise<void> {
	const valid = blocksSchema.parse(blocks);
	await db.transaction(async tx => {
		const pageFilter = and(eq(documentBlocks.documentId, documentId), eq(documentBlocks.page, page));
		const stored = await tx
			.select({ content: documentBlocks.content })
			.from(documentBlocks)
			.where(and(pageFilter, sql`${documentBlocks.content}->>'type' = 'figure'`));
		const described = new Map(stored.flatMap(row => (row.content.type === 'figure' && row.content.description ? [[`${row.content.id}:${row.content.assetKey}`, row.content.description]] : [])));

		await tx.delete(documentBlocks).where(pageFilter);
		if (valid.length === 0) return;
		const rows = valid.map((block, position) => {
			const description = block.type === 'figure' && !block.description ? described.get(`${block.id}:${block.assetKey}`) : undefined;
			return { blockId: block.id, content: description && block.type === 'figure' ? { ...block, description } : block, documentId, page, position };
		});
		await tx.insert(documentBlocks).values(rows);
	});
}

/** Figure blocks of a page that still have no description, in reading order. */
export async function pendingFigures(documentId: string, page: number): Promise<readonly FigureBlock[]> {
	const rows = await db
		.select({ content: documentBlocks.content })
		.from(documentBlocks)
		.where(
			and(
				eq(documentBlocks.documentId, documentId),
				eq(documentBlocks.page, page),
				sql`${documentBlocks.content}->>'type' = 'figure'`,
				sql`coalesce(${documentBlocks.content}->>'description', '') = ''`
			)
		)
		.orderBy(asc(documentBlocks.position));
	return rows.flatMap(row => (row.content.type === 'figure' ? [row.content] : []));
}

/** Stores the description of one figure block. */
export async function saveFigureDescription(documentId: string, figure: FigureBlock, description: string): Promise<void> {
	const content = blocksSchema.parse([{ ...figure, description }])[0];
	if (!content) return;
	await db
		.update(documentBlocks)
		.set({ content })
		.where(and(eq(documentBlocks.documentId, documentId), eq(documentBlocks.blockId, figure.id)));
}

/** A document whose upload was never confirmed. */
export interface AbandonedUpload {
	readonly id: string;
	readonly workspaceId: string;
}

/**
 * Documents still `uploading` that were created before `before`, oldest first.
 *
 * @param before - Uploads created earlier are abandoned.
 * @param limit - Most documents to return.
 */
export async function abandonedUploads(before: Date, limit: number): Promise<readonly AbandonedUpload[]> {
	return await db
		.select({ id: documents.id, workspaceId: documents.workspaceId })
		.from(documents)
		.where(and(eq(documents.status, 'uploading'), lt(documents.createdAt, before)))
		.orderBy(asc(documents.createdAt))
		.limit(limit);
}

/** Deletes a document row only while it is still `uploading`, so a late confirmation is never lost. */
export async function deleteAbandonedUpload(documentId: string): Promise<void> {
	await db.delete(documents).where(and(eq(documents.id, documentId), eq(documents.status, 'uploading')));
}
