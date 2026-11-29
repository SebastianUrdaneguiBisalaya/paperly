/**
 * Hybrid retrieval inside the selected documents of one workspace: pgvector
 * (HNSW, cosine) and full-text (`tsvector`) candidates fused with RRF,
 * returned with the citations the viewer needs to highlight the source blocks.
 *
 * @module
 */

import { type CallCost, computeCost, fromEmbeddingUsage, type Provider } from '@paperly/ai';
import type { BoundingBox } from '@paperly/blocks';
import { db } from '@paperly/database';
import { chunks, documentBlocks, documents } from '@paperly/database/schema';
import { embed } from 'ai';
import { and, cosineDistance, desc, eq, inArray, type SQL, sql } from 'drizzle-orm';
import { z } from 'zod';
import { loadEmbedder } from '../embedding/embedder';
import { attempt, failure, type RagResult, success, validationFailure } from '../errors';
import { reciprocalRankFusion } from './rrf';

/** Results returned when `topK` is not given. */
export const DEFAULT_TOP_K = 8;

/** The largest `topK` accepted. */
export const MAX_TOP_K = 20;

/** Candidates taken from each retriever per requested result. */
const CANDIDATES_PER_RESULT = 4;

/** The most documents one search accepts; reports may keep every document of a workspace. */
export const MAX_SEARCH_DOCUMENTS = 1000;

const inputSchema = z.object({
	documentIds: z.array(z.uuid()).min(1).max(MAX_SEARCH_DOCUMENTS),
	query: z.string().trim().min(1).max(2000),
	topK: z.number().int().min(1).max(MAX_TOP_K).default(DEFAULT_TOP_K),
	workspaceId: z.uuid(),
});

/** Input of {@link searchWorkspace}. */
export interface SearchInput {
	/** The only documents searched, checked against the workspace by the caller; those not `ready` yet are skipped. */
	readonly documentIds: readonly string[];
	/** The user's question or keywords. */
	readonly query: string;
	/** How many results to return, 1 to {@link MAX_TOP_K}. */
	readonly topK?: number;
	/** The only workspace searched; take it after `requireWorkspaceAccess`. */
	readonly workspaceId: string;
}

/** A source block of a result, to highlight on the original document. */
export interface CitedBlock {
	/** Missing for blocks read by a vision model; highlight the page instead. */
	readonly bbox?: BoundingBox;
	readonly blockId: string;
	readonly page: number;
}

/** Where a result comes from. */
export interface Citation {
	readonly blockIds: readonly string[];
	/** The blocks still stored for the document, in `blockIds` order. */
	readonly blocks: readonly CitedBlock[];
	readonly documentId: string;
	readonly documentName: string;
	/** The page the chunk starts on. */
	readonly page: number;
}

/** One retrieved chunk. */
export interface SearchResult {
	readonly chunkId: string;
	readonly citation: Citation;
	/** The chunk's Markdown, to put in the LLM context. */
	readonly content: string;
	/** RRF score; higher is better. */
	readonly score: number;
}

/** The results and the cost of embedding the query. */
export interface SearchResponse {
	/** Cost of the query embedding (feature `embedding`). */
	readonly cost: CallCost;
	readonly provider: Provider;
	/** Best first, at most `topK`. */
	readonly results: readonly SearchResult[];
}

/**
 * Searches the chunks of the given documents of one workspace. Both
 * retrievers filter by `workspaceId` and by the documents that are `ready`
 * (chunks are written page by page while a document is processed); HNSW
 * iterative scans keep the vector candidates complete despite that filter
 * (pgvector 0.8+).
 *
 * @returns The results with citations and the query cost, or
 * `validation_error`, `ai_error`, `embedding_error` or `database_error`.
 *
 * @example
 * ```ts
 * const found = await searchWorkspace({ documentIds, query: question, workspaceId });
 * if (!found.ok) return found;
 * const context = found.data.results.map(result => result.content).join('\n\n---\n\n');
 * ```
 */
export async function searchWorkspace(input: SearchInput): Promise<RagResult<SearchResponse>> {
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) return validationFailure('Invalid search input.', parsed.error);
	const { documentIds, query, topK, workspaceId } = parsed.data;
	const scope = inScope(workspaceId, documentIds);
	const candidates = topK * CANDIDATES_PER_RESULT;

	const embedder = await loadEmbedder();
	if (!embedder.ok) return embedder;
	const embedded = await attempt('embedding_error', 'Could not embed the query.', () => embed({ model: embedder.data.model, value: query }));
	if (!embedded.ok) return embedded;
	const cost = computeCost(embedder.data.catalog, fromEmbeddingUsage(embedded.data.usage));
	if (!cost.ok) return failure('ai_error', cost.error.message, { cause: cost.error });

	const tsQuery = sql`websearch_to_tsquery('simple', ${query})`;
	const rankings = await attempt('database_error', 'Could not search the workspace.', () =>
		db.transaction(async tx => {
			await tx.execute(sql`SET LOCAL hnsw.iterative_scan = relaxed_order`);
			const byVector = await tx.select({ id: chunks.id }).from(chunks).where(scope).orderBy(cosineDistance(chunks.embedding, embedded.data.embedding)).limit(candidates);
			const byText = await tx
				.select({ id: chunks.id })
				.from(chunks)
				.where(and(scope, sql`${chunks.searchVector} @@ ${tsQuery}`))
				.orderBy(desc(sql`ts_rank_cd(${chunks.searchVector}, ${tsQuery})`))
				.limit(candidates);
			return [byVector.map(row => row.id), byText.map(row => row.id)];
		})
	);
	if (!rankings.ok) return rankings;

	const fused = reciprocalRankFusion(rankings.data, { limit: topK });
	const results = await loadResults(workspaceId, fused);
	if (!results.ok) return results;
	return success({ cost: cost.data, provider: embedder.data.catalog.provider, results: results.data });
}

/** Chunks of the workspace that belong to one of the documents, once that document is `ready`. */
function inScope(workspaceId: string, documentIds: readonly string[]): SQL | undefined {
	const ready = db
		.select({ id: documents.id })
		.from(documents)
		.where(and(eq(documents.workspaceId, workspaceId), eq(documents.status, 'ready'), inArray(documents.id, [...documentIds])));
	return and(eq(chunks.workspaceId, workspaceId), inArray(chunks.documentId, ready));
}

/** Loads the fused chunks with their document and source blocks, keeping the fused order. */
async function loadResults(workspaceId: string, fused: readonly { readonly id: string; readonly score: number }[]): Promise<RagResult<readonly SearchResult[]>> {
	if (fused.length === 0) return success([]);

	const rows = await attempt('database_error', 'Could not load the search results.', () =>
		db
			.select({ blockIds: chunks.blockIds, content: chunks.content, documentId: chunks.documentId, documentName: documents.name, id: chunks.id, page: chunks.page })
			.from(chunks)
			.innerJoin(documents, eq(documents.id, chunks.documentId))
			.where(
				and(
					eq(chunks.workspaceId, workspaceId),
					inArray(
						chunks.id,
						fused.map(result => result.id)
					)
				)
			)
	);
	if (!rows.ok) return rows;

	const documentIds = [...new Set(rows.data.map(row => row.documentId))];
	const blockIds = [...new Set(rows.data.flatMap(row => row.blockIds))];
	const blocks = await attempt('database_error', 'Could not load the cited blocks.', () =>
		db
			.select({ blockId: documentBlocks.blockId, content: documentBlocks.content, documentId: documentBlocks.documentId })
			.from(documentBlocks)
			.where(and(inArray(documentBlocks.documentId, documentIds), inArray(documentBlocks.blockId, blockIds)))
	);
	if (!blocks.ok) return blocks;

	const blockByKey = new Map(blocks.data.map(row => [`${row.documentId}:${row.blockId}`, row.content]));
	const rowById = new Map(rows.data.map(row => [row.id, row]));

	return success(
		fused.flatMap(({ id, score }) => {
			const row = rowById.get(id);
			if (!row) return [];
			const cited = row.blockIds.flatMap(blockId => {
				const block = blockByKey.get(`${row.documentId}:${blockId}`);
				if (!block) return [];
				return [block.bbox ? { bbox: block.bbox, blockId, page: block.page } : { blockId, page: block.page }];
			});
			return [
				{
					chunkId: row.id,
					citation: { blockIds: row.blockIds, blocks: cited, documentId: row.documentId, documentName: row.documentName, page: row.page },
					content: row.content,
					score,
				},
			];
		})
	);
}
