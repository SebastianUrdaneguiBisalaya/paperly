import { describe, expect, test } from 'bun:test';
import { type ChatSource, citedSources } from './citations';

function source(number: number): ChatSource {
	return { blockIds: [`b${number}`], chunkId: `c${number}`, documentId: 'd', documentName: 'Doc.pdf', number, page: number };
}

const sources = [source(1), source(2), source(3)];

describe('citedSources', () => {
	test('returns the cited sources in order of first appearance', () => {
		expect(citedSources('Revenue grew [2]. Costs fell [1] and [2].', sources).map(cited => cited.number)).toEqual([2, 1]);
	});

	test('reads grouped and adjacent citations', () => {
		expect(citedSources('Both [3, 1] agree [2][3].', sources).map(cited => cited.number)).toEqual([3, 1, 2]);
	});

	test('ignores numbers without a source and text in brackets', () => {
		expect(citedSources('See [9], [0] and [note].', sources)).toEqual([]);
	});
});
