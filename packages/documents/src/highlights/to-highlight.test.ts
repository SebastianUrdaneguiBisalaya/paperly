import { describe, expect, test } from 'bun:test';
import type { Block } from '@paperly/blocks';
import { toHighlight } from './to-highlight';

function paragraph(id: string, page: number, text: string, bbox?: readonly [number, number, number, number]): Block {
	return { ...(bbox ? { bbox } : {}), id, page, content: [{ text }], type: 'paragraph' };
}

describe('toHighlight', () => {
	test('returns null without blocks', () => {
		expect(toHighlight([])).toBeNull();
	});

	test('returns the boxes of digital blocks and no text', () => {
		const highlight = toHighlight([paragraph('b1', 2, 'First', [10, 20, 300, 40]), paragraph('b2', 3, 'Second', [10, 60, 300, 80])]);
		expect(highlight).toEqual({
			boxes: [
				{ bbox: [10, 20, 300, 40], blockId: 'b1', page: 2 },
				{ bbox: [10, 60, 300, 80], blockId: 'b2', page: 3 },
			],
			page: 2,
			text: null,
		});
	});

	test('falls back to the text of blocks without a position', () => {
		const highlight = toHighlight([paragraph('b1', 4, 'Scanned text'), paragraph('b2', 4, 'Placed', [1, 2, 3, 4])]);
		expect(highlight?.page).toBe(4);
		expect(highlight?.boxes).toEqual([{ bbox: [1, 2, 3, 4], blockId: 'b2', page: 4 }]);
		expect(highlight?.text).toContain('Scanned text');
		expect(highlight?.text).not.toContain('Placed');
	});
});
