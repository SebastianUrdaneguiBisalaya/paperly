/**
 * The numbered sources of an answer and the citations the model wrote.
 *
 * @module
 */

import type { SearchResult } from '@paperly/rag';

/** A retrieved chunk offered to the model as `[number]`. */
export interface ChatSource {
	readonly blockIds: readonly string[];
	readonly chunkId: string;
	readonly documentId: string;
	readonly documentName: string;
	/** The source's number in the prompt and in the answer, from 1. */
	readonly number: number;
	/** The page the chunk starts on. */
	readonly page: number;
}

/**
 * Numbers the search results as the model sees them.
 *
 * @param results - The search results, best first.
 */
export function toSources(results: readonly SearchResult[]): readonly ChatSource[] {
	return results.map((result, index) => ({
		blockIds: result.citation.blockIds,
		chunkId: result.chunkId,
		documentId: result.citation.documentId,
		documentName: result.citation.documentName,
		number: index + 1,
		page: result.citation.page,
	}));
}

/**
 * The sources an answer cites with `[n]` (also `[1, 3]` or `[2][4]`), in order
 * of first appearance. Numbers that match no source are ignored.
 *
 * @param text - The answer.
 * @param sources - The numbered sources offered to the model.
 *
 * @example
 * ```ts
 * citedSources('Revenue grew [2], costs fell [1, 2].', sources).map(source => source.number); // [2, 1]
 * ```
 */
export function citedSources(text: string, sources: readonly ChatSource[]): readonly ChatSource[] {
	const byNumber = new Map(sources.map(source => [source.number, source]));
	const cited = new Map<number, ChatSource>();
	for (const match of text.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
		for (const part of (match[1] ?? '').split(',')) {
			const source = byNumber.get(Number(part.trim()));
			if (source && !cited.has(source.number)) cited.set(source.number, source);
		}
	}
	return [...cited.values()];
}
