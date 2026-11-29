import { describe, expect, test } from 'bun:test';
import type { MessageSelection } from '@paperly/database/schema';
import { countLines, selectionsQuery, withSelections } from './selection-text';

const selection: MessageSelection = { documentId: 'd1', documentName: 'Q3.pdf', kind: 'text', lines: 2, page: 4, text: 'Revenue grew 12%\nin Q3' };
const figure: MessageSelection = { description: 'A bar chart of revenue by quarter.', documentId: 'd1', documentName: 'Q3.pdf', key: 'k', kind: 'image', page: 2, source: 'figure' };
const area: MessageSelection = { ...figure, description: null, source: 'area' };

describe('withSelections', () => {
	test('quotes a text with its document and page before the question', () => {
		expect(withSelections('Why?', [selection])).toBe('The user selected this text in "Q3.pdf", page 4:\n"""\nRevenue grew 12%\nin Q3\n"""\n\nWhy?');
	});

	test('is the question alone without selections', () => {
		expect(withSelections('Why?', [])).toBe('Why?');
	});

	test('says a figure is attached, with its description', () => {
		expect(withSelections('What does it show?', [figure])).toBe(
			'The user selected a figure of "Q3.pdf", page 2, attached as image 1.\nThe figure\'s description: A bar chart of revenue by quarter.\n\nWhat does it show?'
		);
	});

	test('keeps the order of the selections and numbers the images', () => {
		expect(withSelections('Compare them.', [area, selection, figure])).toBe(
			[
				'The user selected an area of "Q3.pdf", page 2, attached as image 1.',
				'The user selected this text in "Q3.pdf", page 4:\n"""\nRevenue grew 12%\nin Q3\n"""',
				'The user selected a figure of "Q3.pdf", page 2, attached as image 2.\nThe figure\'s description: A bar chart of revenue by quarter.',
				'Compare them.',
			].join('\n\n')
		);
	});
});

describe('selectionsQuery', () => {
	test('adds the start of long selections to the question', () => {
		const query = selectionsQuery('Why?', [
			{ ...selection, text: 'a'.repeat(5000) },
			{ ...selection, text: 'b'.repeat(5000) },
		]);
		expect(query.startsWith('Why?\n')).toBe(true);
		expect(query.length).toBeLessThan(1100);
	});

	test('adds the texts and figure descriptions, skipping areas', () => {
		expect(selectionsQuery('Why?', [selection, area, figure])).toBe('Why?\nRevenue grew 12%\nin Q3\nA bar chart of revenue by quarter.');
	});
});

describe('countLines', () => {
	test('counts the non-empty lines', () => {
		expect(countLines('one\n\n two \n')).toBe(2);
	});
});
