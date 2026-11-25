import { describe, expect, test } from 'bun:test';
import type { Block } from '@paperly/blocks';
import { chunkBlocks } from './chunk-blocks';

let counter = 0;
function paragraph(page: number, text: string): Block {
	counter++;
	return { content: [{ text }], id: `p${page}-b${counter}`, page, type: 'paragraph' };
}

const words = (count: number, word = 'lorem') => Array.from({ length: count }, () => word).join(' ');

describe('chunkBlocks', () => {
	test('packs whole blocks and never crosses a page', () => {
		const blocks = [paragraph(1, 'Alpha.'), paragraph(1, 'Beta.'), paragraph(2, 'Gamma.')];
		const ids = blocks.map(block => block.id);

		const result = chunkBlocks(blocks);

		expect(result.data).toEqual([
			{ blockIds: ids.slice(0, 2), content: 'Alpha.\n\nBeta.', page: 1 },
			{ blockIds: ids.slice(2), content: 'Gamma.', page: 2 },
		]);
	});

	test('respects maxChars and repeats the trailing blocks that fit in the overlap', () => {
		const blocks = [paragraph(1, words(10, 'aaaa')), paragraph(1, words(10, 'bbbb')), paragraph(1, 'short tail'), paragraph(1, words(10, 'cccc'))];
		const ids = blocks.map(block => block.id);

		const result = chunkBlocks(blocks, { maxChars: 120, overlapChars: 20 });
		const chunks = result.data ?? [];

		expect(chunks.length).toBe(2);
		for (const chunk of chunks) expect(chunk.content.length).toBeLessThanOrEqual(120);
		expect(chunks[0]?.blockIds).toEqual(ids.slice(0, 3));
		expect(chunks[1]?.blockIds).toEqual(ids.slice(2));
	});

	test('splits a block longer than maxChars into overlapping slices that keep its id', () => {
		const long = paragraph(3, words(100));

		const chunks = chunkBlocks([long], { maxChars: 150, overlapChars: 30 }).data ?? [];

		expect(chunks.length).toBeGreaterThan(1);
		for (const chunk of chunks) {
			expect(chunk.blockIds).toEqual([long.id]);
			expect(chunk.page).toBe(3);
			expect(chunk.content.length).toBeLessThanOrEqual(150);
		}
		expect(chunks.map(chunk => chunk.content).join(' ').length).toBeGreaterThanOrEqual(words(100).length);
	});

	test('every chunk is traceable to existing blocks in order, and empty blocks are skipped', () => {
		const blocks = [paragraph(1, ''), ...Array.from({ length: 30 }, (_, index) => paragraph(1 + Math.floor(index / 10), `Sentence number ${index} of the document.`))];
		const ids = blocks.map(block => block.id);

		const chunks = chunkBlocks(blocks, { maxChars: 200, overlapChars: 50 }).data ?? [];

		expect(chunks.flatMap(chunk => chunk.blockIds)).not.toContain(blocks[0]?.id);
		for (const chunk of chunks) {
			const positions = chunk.blockIds.map(id => ids.indexOf(id));
			expect(positions.every(position => position > 0)).toBe(true);
			expect(positions).toEqual([...positions].sort((a, b) => a - b));
		}
		expect(new Set(chunks.flatMap(chunk => chunk.blockIds)).size).toBe(30);
	});

	test('rejects an overlap that is not smaller than half the size', () => {
		const result = chunkBlocks([paragraph(1, 'x')], { maxChars: 200, overlapChars: 100 });

		expect(result.error?.code).toBe('validation_error');
	});
});
