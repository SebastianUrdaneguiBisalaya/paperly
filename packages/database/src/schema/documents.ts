/**
 * Uploaded documents, their units (pages, slides or sections) and their
 * blocks, the source of truth extracted from each unit. There is no table for
 * images or renders: the viewer shows the original file and page renders are
 * temporary S3 objects.
 *
 * @module
 */

import type { Block } from '@paperly/blocks';
import { gte, ne, or, type SQL } from 'drizzle-orm';
import { bigint, index, integer, jsonb, pgEnum, pgTable, text, unique, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, updatedAt } from './columns';
import { workspaces } from './workspaces';

/**
 * After this long in `uploading`, an upload is abandoned: it no longer counts
 * toward the plan's document limit, cannot be confirmed, and the
 * `expire-uploads` task deletes it.
 */
export const ABANDONED_UPLOAD_AFTER_MS = 60 * 60 * 1000;

/** Where a document is in the upload and processing pipeline. */
export const documentStatus = pgEnum('document_status', ['uploading', 'processing', 'ready', 'failed']);

/** How a unit's blocks were produced: from its text layer, or by a vision model. */
export const unitKind = pgEnum('unit_kind', ['digital', 'scanned']);

export const documents = pgTable(
	'documents',
	{
		id: id(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		/** The original file name, shown in the UI. */
		name: text('name').notNull(),
		status: documentStatus('status').default('uploading').notNull(),
		/** S3 key of the original file. */
		storageKey: text('storage_key').notNull().unique(),
		/** Hex SHA-256 of the original file, computed by `ingest-document` from the stored object; `null` until then. */
		sha256: text('sha256'),
		sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
		contentType: text('content_type').notNull(),
		/** S3 key of the first page's preview (`documentThumbnailKey`); `null` until it is rendered, or when it could not be. */
		thumbnailKey: text('thumbnail_key'),
		/** Pages, slides or sections; `null` until the file has been read. */
		unitCount: integer('unit_count'),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	table => [index('documents_workspace_id_idx').on(table.workspaceId, table.createdAt, table.id), index('documents_sha256_idx').on(table.workspaceId, table.sha256)]
);

export const documentUnits = pgTable(
	'document_units',
	{
		id: id(),
		documentId: uuid('document_id')
			.notNull()
			.references(() => documents.id, { onDelete: 'cascade' }),
		/** The 1-based unit number (page, slide or section). */
		unit: integer('unit').notNull(),
		kind: unitKind('kind').notNull(),
		createdAt: createdAt(),
	},
	table => [unique('document_units_document_unit_key').on(table.documentId, table.unit)]
);

export const documentBlocks = pgTable(
	'document_blocks',
	{
		id: id(),
		documentId: uuid('document_id')
			.notNull()
			.references(() => documents.id, { onDelete: 'cascade' }),
		/** The block's own `id`, unique inside its document; referenced by `chunks.block_ids`. */
		blockId: text('block_id').notNull(),
		/** The unit the block belongs to (`Block.page`). */
		page: integer('page').notNull(),
		/** Reading order inside its page, from 0; the document order is `(page, position)`. */
		position: integer('position').notNull(),
		/** The block, including its optional `bbox`. Validate it with `blockSchema` from `@paperly/blocks` before writing. */
		content: jsonb('content').$type<Block>().notNull(),
		createdAt: createdAt(),
	},
	table => [unique('document_blocks_document_block_key').on(table.documentId, table.blockId), index('document_blocks_document_position_idx').on(table.documentId, table.position)]
);

/**
 * The documents that are not abandoned uploads: what the workspace lists and
 * what counts toward the plan's document limit.
 *
 * @param now - The current time, in milliseconds.
 */
export function notAbandoned(now: number = Date.now()): SQL | undefined {
	return or(ne(documents.status, 'uploading'), gte(documents.createdAt, new Date(now - ABANDONED_UPLOAD_AFTER_MS)));
}
