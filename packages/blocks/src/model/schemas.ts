/**
 * Zod schemas of the document block model. Types are inferred from them in
 * `./types`, so validation and typing never drift apart.
 *
 * @module
 */

import { z } from 'zod';

/** A run of text sharing the same formatting, optionally linked. */
export const inlineSchema = z
	.object({
		text: z.string(),
		bold: z.boolean().optional(),
		italic: z.boolean().optional(),
		href: z.url().optional(),
	})
	.readonly();

/** The inline content of a heading, paragraph, list item or table cell. */
export const inlinesSchema = z.array(inlineSchema).readonly();

/**
 * Where a block is on its page: `[x1, y1, x2, y2]` in PDF points, origin at
 * the bottom-left. Used to highlight citations on the original document.
 */
export const bboxSchema = z
	.tuple([z.number(), z.number(), z.number(), z.number()])
	.readonly()
	.refine(([x1, y1, x2, y2]) => x1 <= x2 && y1 <= y2, { error: 'Expected [x1, y1, x2, y2] with x1 <= x2 and y1 <= y2.' });

/** Fields shared by every block. */
const blockBaseShape = {
	/** Position on the page. Missing when it is unknown (e.g. blocks read by a vision model). */
	bbox: bboxSchema.optional(),
	/** Stable identifier of the block within its document. */
	id: z.string().min(1),
	/**
	 * The 1-based unit the block comes from: a page (PDF), a slide (PPTX) or a
	 * section (DOCX, Markdown). Named `page` because the viewer and citations
	 * show it as such.
	 */
	page: z.number().int().positive(),
};

/** A section heading, level 1 to 3. */
export const headingBlockSchema = z
	.object({
		...blockBaseShape,
		type: z.literal('heading'),
		level: z.literal([1, 2, 3]),
		content: inlinesSchema,
	})
	.readonly();

/** A paragraph of text. */
export const paragraphBlockSchema = z
	.object({
		...blockBaseShape,
		type: z.literal('paragraph'),
		content: inlinesSchema,
	})
	.readonly();

/** One item of a list. */
export const listItemBlockSchema = z
	.object({
		...blockBaseShape,
		type: z.literal('list_item'),
		content: inlinesSchema,
	})
	.readonly();

/** A table: rows of cells, each cell holding inline content. The first row is the header. */
export const tableBlockSchema = z
	.object({
		...blockBaseShape,
		type: z.literal('table'),
		rows: z.array(z.array(inlinesSchema).readonly()).readonly(),
	})
	.readonly();

/** An image or chart, stored as an asset and described by an LLM. */
export const figureBlockSchema = z
	.object({
		...blockBaseShape,
		type: z.literal('figure'),
		assetKey: z.string().min(1),
		description: z.string(),
	})
	.readonly();

/** Any block of a document. */
export const blockSchema = z.discriminatedUnion('type', [headingBlockSchema, paragraphBlockSchema, listItemBlockSchema, tableBlockSchema, figureBlockSchema]);

/** The blocks of a document or page, in reading order. */
export const blocksSchema = z.array(blockSchema).readonly();
