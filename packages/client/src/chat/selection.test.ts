import { describe, expect, test } from 'bun:test';
import { selectedLines, selectionInput } from './selection';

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
