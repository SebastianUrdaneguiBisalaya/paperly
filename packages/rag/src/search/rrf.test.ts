import { describe, expect, test } from 'bun:test';
import { reciprocalRankFusion } from './rrf';

describe('reciprocalRankFusion', () => {
	test('ranks ids found by both retrievers first', () => {
		const fused = reciprocalRankFusion(
			[
				['a', 'b', 'c'],
				['c', 'b', 'd'],
			],
			{ limit: 10 }
		);

		expect(fused.map(result => result.id)).toEqual(['c', 'b', 'a', 'd']);
		expect(fused[0]?.score).toBeCloseTo(1 / 61 + 1 / 63);
		expect(fused[1]?.score).toBeCloseTo(2 / 62);
		expect(fused[2]?.score).toBeCloseTo(1 / 61);
	});

	test('bounds the results to the limit', () => {
		expect(reciprocalRankFusion([['a', 'b', 'c']], { limit: 2 }).map(result => result.id)).toEqual(['a', 'b']);
	});

	test('counts a repeated id once per ranking, at its best rank', () => {
		const fused = reciprocalRankFusion([['a', 'a', 'b']], { k: 0, limit: 5 });

		expect(fused).toEqual([
			{ id: 'a', score: 1 },
			{ id: 'b', score: 1 / 3 },
		]);
	});

	test('keeps first-appearance order on ties and handles empty rankings', () => {
		expect(reciprocalRankFusion([['x'], ['y'], []], { limit: 5 }).map(result => result.id)).toEqual(['x', 'y']);
		expect(reciprocalRankFusion([], { limit: 5 })).toEqual([]);
	});
});
