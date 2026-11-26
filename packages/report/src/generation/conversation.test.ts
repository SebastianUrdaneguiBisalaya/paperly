import { describe, expect, test } from 'bun:test';
import { conversationDigest, mergeSources } from './conversation';

const documentId = '0b9c7a4e-5d1f-4c2a-9e3b-1f2d3c4b5a69';

function source(page: number, content = `Page ${page}`) {
	return { citation: { blockIds: [`p${page}-b0`], documentId, documentName: 'Annual report.pdf', page }, content };
}

describe('conversationDigest', () => {
	test('lists the messages oldest first without citation markers', () => {
		const digest = conversationDigest([
			{ content: 'How did revenue change?', role: 'user' },
			{ content: 'It grew 12% [1], mostly abroad [2, 3].', role: 'assistant' },
		]);
		expect(digest).toBe('User: How did revenue change?\nAssistant: It grew 12%, mostly abroad.');
	});

	test('leaves out the oldest messages beyond the budget', () => {
		const digest = conversationDigest(
			[
				{ content: 'First question', role: 'user' },
				{ content: 'Second question', role: 'user' },
				{ content: 'Third question', role: 'user' },
			],
			50
		);
		expect(digest).toBe('User: Second question\nUser: Third question');
	});

	test('cuts long messages', () => {
		const digest = conversationDigest([{ content: 'x'.repeat(5000), role: 'assistant' }]);
		expect(digest.length).toBeLessThan(1600);
		expect(digest.endsWith('…')).toBe(true);
	});
});

describe('mergeSources', () => {
	test('puts cited chunks first and drops duplicates', () => {
		const merged = mergeSources([source(7), source(3)], [source(3, 'duplicate'), source(9)]);
		expect(merged.map(item => item.citation.page)).toEqual([7, 3, 9]);
		expect(merged[1]?.content).toBe('Page 3');
	});

	test('keeps at most max sources', () => {
		expect(mergeSources([source(1), source(2)], [source(3)], 2)).toHaveLength(2);
	});
});
