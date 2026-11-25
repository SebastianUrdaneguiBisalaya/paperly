/**
 * Retrieval chunks: groups of blocks with their embedding (pgvector) and a
 * full-text search vector, so chat can combine semantic and keyword search.
 *
 * Requires the `vector` extension, enabled by the first product migration.
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { index, integer, pgTable, text, unique, uuid, vector } from 'drizzle-orm/pg-core';
import { createdAt, id, tsvector } from './columns';
import { documents } from './documents';
import { workspaces } from './workspaces';

/** Dimensions of `text-embedding-3-small`, the fixed embedding model. */
export const EMBEDDING_DIMENSIONS = 1536;

export const chunks = pgTable(
	'chunks',
	{
		id: id(),
		/** Denormalized from the document so retrieval filters by workspace without a join. */
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		documentId: uuid('document_id')
			.notNull()
			.references(() => documents.id, { onDelete: 'cascade' }),
		/** Order inside the document, from 0. A retry overwrites the same position. */
		position: integer('position').notNull(),
		/** The unit the chunk starts on. */
		page: integer('page').notNull(),
		content: text('content').notNull(),
		/** `document_blocks.block_id` of every block in the chunk, in order. */
		blockIds: text('block_ids').array().notNull(),
		embedding: vector('embedding', { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
		embeddingModel: text('embedding_model').notNull(),
		/** Generated from `content` with the language-neutral `simple` configuration. */
		searchVector: tsvector('search_vector').generatedAlwaysAs(sql`to_tsvector('simple', "content")`).notNull(),
		createdAt: createdAt(),
	},
	table => [
		unique('chunks_document_position_key').on(table.documentId, table.position),
		index('chunks_workspace_id_idx').on(table.workspaceId),
		index('chunks_embedding_idx').using('hnsw', table.embedding.op('vector_cosine_ops')),
		index('chunks_search_vector_idx').using('gin', table.searchVector),
	]
);
