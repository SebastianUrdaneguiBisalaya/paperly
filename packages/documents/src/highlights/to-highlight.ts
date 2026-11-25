/**
 * Builds citation highlights from cited blocks, as a pure function.
 *
 * @module
 */

import { type Block, type BoundingBox, toMarkdown } from '@paperly/blocks';

/** A cited block with a known position. */
export interface HighlightBox {
	readonly bbox: BoundingBox;
	readonly blockId: string;
	/** The 1-based page the box is on. */
	readonly page: number;
}

/** What the viewer needs to show a citation. */
export interface CitationHighlight {
	/** Boxes to draw, in document order. */
	readonly boxes: readonly HighlightBox[];
	/** The page to open: the first cited block's page. */
	readonly page: number;
	/** Markdown of the cited blocks without a position (scanned pages); `null` when every block has one. */
	readonly text: string | null;
}

/**
 * Builds the highlight of cited blocks.
 *
 * @param blocks - The cited blocks, in document order.
 * @returns The highlight, or `null` when there are no blocks.
 *
 * @example
 * ```ts
 * toHighlight([{ bbox: [10, 20, 300, 40], id: 'b1', page: 2, text: [...], type: 'paragraph' }]);
 * // { boxes: [{ bbox: [10, 20, 300, 40], blockId: 'b1', page: 2 }], page: 2, text: null }
 * ```
 */
export function toHighlight(blocks: readonly Block[]): CitationHighlight | null {
	const [first] = blocks;
	if (!first) return null;
	const boxes = blocks.flatMap(block => (block.bbox ? [{ bbox: block.bbox, blockId: block.id, page: block.page }] : []));
	const unplaced = blocks.filter(block => !block.bbox);
	return { boxes, page: first.page, text: unplaced.length > 0 ? toMarkdown(unplaced) : null };
}
