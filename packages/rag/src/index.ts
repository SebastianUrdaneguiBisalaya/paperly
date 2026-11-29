/**
 * `@paperly/rag`: indexing and retrieval with citations.
 *
 * - {@link chunkBlocks} groups blocks into page-bound chunks that keep their `blockIds`.
 * - {@link indexDocument} chunks a stored document page by page and embeds it in batches.
 * - {@link searchWorkspace} runs a hybrid search (pgvector + `tsvector`, fused with
 *   {@link reciprocalRankFusion}) inside one workspace and returns citations with the
 *   blocks' `bbox` for highlighting.
 *
 * Errors are returned as results, never thrown.
 *
 * @example
 * ```ts
 * import { searchWorkspace } from '@paperly/rag';
 *
 * const found = await searchWorkspace({ documentIds, query, workspaceId, topK: 8 });
 * if (found.ok) for (const result of found.data.results) console.log(result.citation.page, result.content);
 * ```
 *
 * @packageDocumentation
 */

export { type Chunk, type ChunkOptions, chunkBlocks, DEFAULT_CHUNK_CHARS, DEFAULT_OVERLAP_CHARS } from './chunking/chunk-blocks';
export { RagError, type RagErrorCode, type RagErrorOptions, type RagFailure, type RagResult, type RagSuccess } from './errors';
export { DEFAULT_EMBEDDING_BATCH_SIZE, type IndexDocumentInput, type IndexSummary, indexDocument } from './indexing/index-document';
export { type FusedResult, RRF_K, reciprocalRankFusion } from './search/rrf';
export {
	type Citation,
	type CitedBlock,
	DEFAULT_TOP_K,
	MAX_SEARCH_DOCUMENTS,
	MAX_TOP_K,
	type SearchInput,
	type SearchResponse,
	type SearchResult,
	searchWorkspace,
} from './search/search-workspace';
