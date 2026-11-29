import { describe, expect, test } from 'bun:test';
import { selectedLines } from './selection';
import { selectionInput } from './selection-schema';

describe('selectedLines', () => {
	test('counts the non-empty lines and trims them', () => {
		expect(selectedLines('  Revenue grew 12%\n\n in Q3 \n')).toEqual({ lines: 2, text: 'Revenue grew 12%\nin Q3' });
	});

	test('is null for a selection of whitespace only', () => {
		expect(selectedLines(' \n\t\n')).toBeNull();
	});
});

describe('selectionInput', () => {
	test('sends the document, page and text, not the name or the line count', () => {
		expect(selectionInput({ documentId: 'd1', documentName: 'Q3.pdf', kind: 'text', lines: 2, page: 4, text: 'a\nb' })).toEqual({ documentId: 'd1', kind: 'text', page: 4, text: 'a\nb' });
	});
});

describe('selectionInput of an image', () => {
	const figure = { blockId: 'p2-b3', description: null, documentId: 'd1', documentName: 'Q3.pdf', key: 'k', kind: 'image', page: 2, source: 'figure' } as const;

	test('sends the key, the source and a figure block, not the name', () => {
		expect(selectionInput(figure)).toEqual({ blockId: 'p2-b3', documentId: 'd1', key: 'k', kind: 'image', page: 2, source: 'figure' });
	});

	test('leaves out the block of an area', () => {
		const { blockId: _, ...area } = figure;
		expect(selectionInput({ ...area, source: 'area' })).toEqual({ documentId: 'd1', key: 'k', kind: 'image', page: 2, source: 'area' });
	});
});
