import { describe, expect, test } from 'bun:test';
import type { MessageSelection } from '@paperly/database/schema';
import { countLines, selectionQuery, withSelection } from './selection-text';

const selection: MessageSelection = { documentId: 'd1', documentName: 'Q3.pdf', kind: 'text', lines: 2, page: 4, text: 'Revenue grew 12%\nin Q3' };

describe('withSelection', () => {
	test('quotes the selection with its document and page before the question', () => {
		expect(withSelection('Why?', selection)).toBe('The user selected this text in "Q3.pdf", page 4:\n"""\nRevenue grew 12%\nin Q3\n"""\n\nWhy?');
	});

	test('is the question alone without a selection', () => {
		expect(withSelection('Why?', null)).toBe('Why?');
	});
});

describe('selectionQuery', () => {
	test('adds the start of a long selection to the question', () => {
		const query = selectionQuery('Why?', { ...selection, text: 'a'.repeat(5000) });
		expect(query.startsWith('Why?\n')).toBe(true);
		expect(query.length).toBeLessThan(1100);
	});
});

describe('countLines', () => {
	test('counts the non-empty lines', () => {
		expect(countLines('one\n\n two \n')).toBe(2);
	});
});

describe('withSelection with an image', () => {
	const figure: MessageSelection = { description: 'A bar chart of revenue by quarter.', documentId: 'd1', documentName: 'Q3.pdf', key: 'k', kind: 'image', page: 2, source: 'figure' };

	test('says a figure is attached, with its description', () => {
		expect(withSelection('What does it show?', figure)).toBe(
			'The user selected a figure of "Q3.pdf", page 2, attached as an image.\nThe figure\'s description: A bar chart of revenue by quarter.\n\nWhat does it show?'
		);
	});

	test('says an area is attached, without a description', () => {
		expect(withSelection('What is this?', { ...figure, description: null, source: 'area' })).toBe('The user selected an area of "Q3.pdf", page 2, attached as an image.\n\nWhat is this?');
	});

	test('adds a figure description to the retrieval query', () => {
		expect(selectionQuery('Why?', figure)).toBe('Why?\nA bar chart of revenue by quarter.');
	});
});
