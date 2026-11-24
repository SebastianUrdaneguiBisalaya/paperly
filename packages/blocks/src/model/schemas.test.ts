import { describe, expect, test } from 'bun:test';
import { blockSchema, blocksSchema } from './schemas';

describe('blockSchema', () => {
	test('accepts every block type', () => {
		const result = blocksSchema.safeParse([
			{ id: 'b1', page: 1, type: 'heading', level: 2, content: [{ text: 'Title', bold: true }] },
			{ id: 'b2', page: 1, type: 'paragraph', content: [{ text: 'Link', href: 'https://example.com' }] },
			{ id: 'b3', page: 2, type: 'list_item', content: [{ text: 'Item', italic: true }] },
			{ id: 'b4', page: 2, type: 'table', rows: [[[{ text: 'A' }], []]] },
			{ id: 'b5', page: 3, type: 'figure', assetKey: 'private/figures/f.png', description: 'A chart.' },
		]);
		expect(result.success).toBe(true);
	});

	test('rejects an unknown block type', () => {
		expect(blockSchema.safeParse({ id: 'b1', page: 1, type: 'quote', content: [] }).success).toBe(false);
	});

	test('rejects a heading level outside 1-3', () => {
		expect(blockSchema.safeParse({ id: 'b1', page: 1, type: 'heading', level: 4, content: [] }).success).toBe(false);
	});

	test('rejects an empty id and a non-positive page', () => {
		expect(blockSchema.safeParse({ id: '', page: 1, type: 'paragraph', content: [] }).success).toBe(false);
		expect(blockSchema.safeParse({ id: 'b1', page: 0, type: 'paragraph', content: [] }).success).toBe(false);
	});

	test('rejects an invalid link', () => {
		expect(blockSchema.safeParse({ id: 'b1', page: 1, type: 'paragraph', content: [{ text: 'x', href: 'not a url' }] }).success).toBe(false);
	});

	test('rejects a figure without an asset key', () => {
		expect(blockSchema.safeParse({ id: 'b1', page: 1, type: 'figure', assetKey: '', description: 'x' }).success).toBe(false);
	});

	test('accepts an optional bbox and rejects an inverted one', () => {
		const block = { id: 'b1', page: 1, type: 'paragraph', content: [] };
		expect(blockSchema.safeParse(block).success).toBe(true);
		expect(blockSchema.safeParse({ ...block, bbox: [72, 700, 300, 712] }).success).toBe(true);
		expect(blockSchema.safeParse({ ...block, bbox: [300, 700, 72, 712] }).success).toBe(false);
		expect(blockSchema.safeParse({ ...block, bbox: [72, 712, 300, 700] }).success).toBe(false);
	});
});
