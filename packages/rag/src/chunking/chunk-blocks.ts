/**
 * Splits blocks into retrieval chunks. A chunk never crosses a page and
 * records the ids of the blocks it was built from, so every answer can be
 * traced back to (and highlighted on) its source.
 *
 * @module
 */

import { type Block, toMarkdown } from '@paperly/blocks';
import { z } from 'zod';
import { type RagResult, success, validationFailure } from '../errors';

/** Default chunk size, in characters (about 500 tokens). */
export const DEFAULT_CHUNK_CHARS = 2000;

/** Default overlap between consecutive chunks of a page, in characters. */
export const DEFAULT_OVERLAP_CHARS = 200;

const optionsSchema = z
	.object({
		maxChars: z.number().int().min(100).default(DEFAULT_CHUNK_CHARS),
		overlapChars: z.number().int().min(0).default(DEFAULT_OVERLAP_CHARS),
	})
	.refine(options => options.overlapChars < options.maxChars / 2, { error: 'overlapChars must be less than half of maxChars.', path: ['overlapChars'] });

/** Size and overlap of the chunks. */
export type ChunkOptions = z.input<typeof optionsSchema>;

/** A group of consecutive blocks of one page, ready to embed. */
export interface Chunk {
	/** `Block.id` of every block in the chunk, in reading order. */
	readonly blockIds: readonly string[];
	/** Markdown of the blocks (or a slice of one block too long to fit). */
	readonly content: string;
	readonly page: number;
}

interface Piece {
	readonly block: Block;
	readonly text: string;
}

/** Separator `toMarkdown` puts between blocks; used to estimate sizes. */
const SEPARATOR_CHARS = 2;

/**
 * Chunks blocks page by page. Blocks are packed whole until `maxChars`; the
 * next chunk of the same page starts with the last blocks of the previous one
 * that fit in `overlapChars`. A block longer than `maxChars` is split into
 * overlapping slices, each keeping that block's id. Empty blocks are skipped.
 *
 * @param blocks - Blocks in reading order (one page or several).
 * @param options - Size and overlap, in characters.
 * @returns The chunks in reading order, or a `validation_error`.
 *
 * @example
 * ```ts
 * const chunks = chunkBlocks(pageBlocks, { maxChars: 1500, overlapChars: 150 });
 * ```
 */
export function chunkBlocks(blocks: readonly Block[], options: ChunkOptions = {}): RagResult<readonly Chunk[]> {
	const parsed = optionsSchema.safeParse(options);
	if (!parsed.success) return validationFailure('Invalid chunk options.', parsed.error);
	const { maxChars, overlapChars } = parsed.data;

	const chunks: Chunk[] = [];
	let current: Piece[] = [];
	let size = 0;

	const emit = () => {
		if (current.length === 0) return;
		const first = current[0];
		if (first) chunks.push({ blockIds: current.map(piece => piece.block.id), content: toMarkdown(current.map(piece => piece.block)), page: first.block.page });
		current = [];
		size = 0;
	};

	for (const block of blocks) {
		const text = toMarkdown([block]);
		if (text === '') continue;
		if (current[0] && current[0].block.page !== block.page) emit();

		if (text.length > maxChars) {
			emit();
			for (const slice of sliceText(text, maxChars, overlapChars)) chunks.push({ blockIds: [block.id], content: slice, page: block.page });
			continue;
		}

		if (current.length > 0 && size + SEPARATOR_CHARS + text.length > maxChars) {
			const tail = overlapTail(current, overlapChars);
			emit();
			const tailSize = sizeOf(tail);
			if (tail.length > 0 && tailSize + SEPARATOR_CHARS + text.length <= maxChars) {
				current = tail;
				size = tailSize;
			}
		}

		size += (current.length > 0 ? SEPARATOR_CHARS : 0) + text.length;
		current.push({ block, text });
	}
	emit();
	return success(chunks);
}

/** The last whole pieces whose combined size fits in `overlapChars`; never all of them. */
function overlapTail(pieces: readonly Piece[], overlapChars: number): Piece[] {
	const tail: Piece[] = [];
	let size = 0;
	for (let index = pieces.length - 1; index > 0; index--) {
		const piece = pieces[index];
		if (!piece) break;
		const next = size + (tail.length > 0 ? SEPARATOR_CHARS : 0) + piece.text.length;
		if (next > overlapChars) break;
		tail.unshift(piece);
		size = next;
	}
	return tail;
}

function sizeOf(pieces: readonly Piece[]): number {
	return pieces.reduce((total, piece, index) => total + (index > 0 ? SEPARATOR_CHARS : 0) + piece.text.length, 0);
}

/** Overlapping slices of at most `maxChars`, cut at whitespace when one is near the end. */
function sliceText(text: string, maxChars: number, overlapChars: number): string[] {
	const slices: string[] = [];
	let start = 0;
	while (start < text.length) {
		let end = Math.min(start + maxChars, text.length);
		if (end < text.length) {
			const space = text.lastIndexOf(' ', end);
			if (space > start + maxChars / 2) end = space;
		}
		const slice = text.slice(start, end).trim();
		if (slice !== '') slices.push(slice);
		if (end >= text.length) break;
		start = Math.max(end - overlapChars, start + 1);
	}
	return slices;
}
