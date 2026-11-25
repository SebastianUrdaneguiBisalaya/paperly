/**
 * Reciprocal Rank Fusion: combines several rankings (e.g. vector and
 * full-text) without comparing their scores, only their positions.
 *
 * @module
 */

/** The usual RRF constant; it dampens the weight of the very first ranks. */
export const RRF_K = 60;

/** One fused entry. */
export interface FusedResult {
	readonly id: string;
	/** Sum of `1 / (k + rank)` over the rankings that contain the id (rank from 1). */
	readonly score: number;
}

/**
 * Fuses rankings with RRF and keeps the best `limit`. An id repeated inside
 * one ranking counts once, at its best rank. Ties keep the order in which ids
 * first appear.
 *
 * @param rankings - Ids ordered from best to worst, one list per retriever.
 * @param options - `limit` (top-k) and the RRF constant `k`.
 *
 * @example
 * ```ts
 * reciprocalRankFusion([['a', 'b'], ['b', 'c']], { limit: 2 });
 * // [{ id: 'b', score: 1/62 + 1/61 }, { id: 'a', score: 1/61 }]
 * ```
 */
export function reciprocalRankFusion(rankings: readonly (readonly string[])[], options: { readonly k?: number; readonly limit: number }): readonly FusedResult[] {
	const k = options.k ?? RRF_K;
	const scores = new Map<string, number>();
	for (const ranking of rankings) {
		const seen = new Set<string>();
		ranking.forEach((id, index) => {
			if (seen.has(id)) return;
			seen.add(id);
			scores.set(id, (scores.get(id) ?? 0) + 1 / (k + index + 1));
		});
	}
	return [...scores]
		.map(([id, score]) => ({ id, score }))
		.sort((a, b) => b.score - a.score)
		.slice(0, Math.max(0, options.limit));
}
