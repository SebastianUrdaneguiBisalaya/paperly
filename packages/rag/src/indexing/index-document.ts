/**
 * Indexes a document: its stored blocks become chunks with embeddings in
 * `chunks`. Pages are read one at a time and embeddings are sent in batches,
 * so memory stays bounded whatever the document size.
 *
 * @module
 */

import { type CallCost, computeCost, fromEmbeddingUsage, type Provider } from '@paperly/ai';
import { db } from '@paperly/database';
import { chunks, documentBlocks, documents } from '@paperly/database/schema';
import { embedMany } from 'ai';
import { and, asc, eq, gte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { type Chunk, type ChunkOptions, chunkBlocks } from '../chunking/chunk-blocks';
import { type Embedder, loadEmbedder } from '../embedding/embedder';
import { attempt, failure, type RagResult, success, validationFailure } from '../errors';

/** Chunks embedded per request by default. */
export const DEFAULT_EMBEDDING_BATCH_SIZE = 64;

const inputSchema = z.object({
	batchSize: z.number().int().min(1).max(512).default(DEFAULT_EMBEDDING_BATCH_SIZE),
	documentId: z.uuid(),
	workspaceId: z.uuid(),
});

/** Input of {@link indexDocument}. */
export interface IndexDocumentInput {
	/** Chunks per embedding request. */
	readonly batchSize?: number;
	/** Size and overlap of the chunks. */
	readonly chunking?: ChunkOptions;
	readonly documentId: string;
	/** The workspace the document must belong to. */
	readonly workspaceId: string;
}

/** What {@link indexDocument} did, with the cost to record in `usage_events`. */
export interface IndexSummary {
	readonly chunkCount: number;
	/** Cost of every embedding call of the run (feature `embedding`). */
	readonly cost: CallCost;
	readonly provider: Provider;
}

interface PendingChunk extends Chunk {
	readonly position: number;
}

/**
 * Chunks and embeds every block of a document. Chunk positions are global
 * to the document, so a retry overwrites the same rows; chunks left over from
 * a longer previous run are deleted.
 *
 * @returns The chunk count and cost, or `validation_error`, `not_found`,
 * `ai_error`, `embedding_error` or `database_error`.
 *
 * @example
 * ```ts
 * const indexed = await indexDocument({ documentId, workspaceId });
 * if (indexed.ok) await recordUsage({ cost: indexed.data.cost, feature: 'embedding', provider: indexed.data.provider, userId, workspaceId });
 * ```
 */
export async function indexDocument(input: IndexDocumentInput): Promise<RagResult<IndexSummary>> {
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) return validationFailure('Invalid index input.', parsed.error);
	const { batchSize, documentId, workspaceId } = parsed.data;

	const found = await attempt('database_error', 'Could not load the document.', () =>
		db
			.select({ id: documents.id })
			.from(documents)
			.where(and(eq(documents.id, documentId), eq(documents.workspaceId, workspaceId)))
			.limit(1)
	);
	if (!found.ok) return found;
	if (found.data.length === 0) return failure('not_found', 'Document not found.');

	const embedder = await loadEmbedder();
	if (!embedder.ok) return embedder;

	const pages = await attempt('database_error', 'Could not load the document pages.', () =>
		db.selectDistinct({ page: documentBlocks.page }).from(documentBlocks).where(eq(documentBlocks.documentId, documentId)).orderBy(asc(documentBlocks.page))
	);
	if (!pages.ok) return pages;

	let pending: PendingChunk[] = [];
	let position = 0;
	let tokens = 0;

	const flush = async (): Promise<RagResult<void>> => {
		if (pending.length === 0) return success(undefined);
		const batch = pending;
		pending = [];
		const embedded = await embedAndStore(embedder.data, batch, { documentId, workspaceId });
		if (!embedded.ok) return embedded;
		tokens += embedded.data;
		return success(undefined);
	};

	for (const { page } of pages.data) {
		const rows = await attempt('database_error', `Could not load the blocks of page ${page}.`, () =>
			db
				.select({ content: documentBlocks.content })
				.from(documentBlocks)
				.where(and(eq(documentBlocks.documentId, documentId), eq(documentBlocks.page, page)))
				.orderBy(asc(documentBlocks.position))
		);
		if (!rows.ok) return rows;

		const pageChunks = chunkBlocks(
			rows.data.map(row => row.content),
			input.chunking
		);
		if (!pageChunks.ok) return pageChunks;
		for (const chunk of pageChunks.data) {
			pending.push({ ...chunk, position });
			position++;
			if (pending.length >= batchSize) {
				const flushed = await flush();
				if (!flushed.ok) return flushed;
			}
		}
	}
	const flushed = await flush();
	if (!flushed.ok) return flushed;

	const pruned = await attempt('database_error', 'Could not delete stale chunks.', () => db.delete(chunks).where(and(eq(chunks.documentId, documentId), gte(chunks.position, position))));
	if (!pruned.ok) return pruned;

	const cost = computeCost(embedder.data.catalog, fromEmbeddingUsage({ tokens }));
	if (!cost.ok) return failure('ai_error', cost.error.message, { cause: cost.error });
	return success({ chunkCount: position, cost: cost.data, provider: embedder.data.catalog.provider });
}

/** Embeds one batch and upserts it; returns the tokens spent. */
async function embedAndStore(embedder: Embedder, batch: readonly PendingChunk[], scope: { readonly documentId: string; readonly workspaceId: string }): Promise<RagResult<number>> {
	const embedded = await attempt('embedding_error', 'Could not embed the chunks.', () => embedMany({ model: embedder.model, values: batch.map(chunk => chunk.content) }));
	if (!embedded.ok) return embedded;

	const rows = batch.flatMap((chunk, index) => {
		const embedding = embedded.data.embeddings[index];
		return embedding
			? [
					{
						blockIds: [...chunk.blockIds],
						content: chunk.content,
						documentId: scope.documentId,
						embedding,
						embeddingModel: embedder.catalog.id,
						page: chunk.page,
						position: chunk.position,
						workspaceId: scope.workspaceId,
					},
				]
			: [];
	});
	if (rows.length !== batch.length) return failure('embedding_error', 'The embedding response is missing vectors.');

	const stored = await attempt('database_error', 'Could not store the chunks.', () =>
		db
			.insert(chunks)
			.values(rows)
			.onConflictDoUpdate({
				set: {
					blockIds: sql`excluded.block_ids`,
					content: sql`excluded.content`,
					embedding: sql`excluded.embedding`,
					embeddingModel: sql`excluded.embedding_model`,
					page: sql`excluded.page`,
				},
				target: [chunks.documentId, chunks.position],
			})
	);
	if (!stored.ok) return stored;
	return success(embedded.data.usage.tokens);
}
