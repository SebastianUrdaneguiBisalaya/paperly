import { describe, expect, test } from 'bun:test';
import type { Block, Inline } from '../model/types';
import { toMarkdown } from './to-markdown';

const paragraph = (id: string, content: readonly Inline[]): Block => ({ id, page: 1, type: 'paragraph', content });
const item = (id: string, text: string): Block => ({ id, page: 1, type: 'list_item', content: [{ text }] });

describe('toMarkdown', () => {
	test('returns an empty string for no blocks', () => {
		expect(toMarkdown([])).toBe('');
	});

	test('renders headings by level', () => {
		const blocks: Block[] = [
			{ id: 'h1', page: 1, type: 'heading', level: 1, content: [{ text: 'One' }] },
			{ id: 'h3', page: 1, type: 'heading', level: 3, content: [{ text: 'Three' }] },
		];
		expect(toMarkdown(blocks)).toBe('# One\n\n### Three');
	});

	test('renders bold, italic, both and links', () => {
		const block = paragraph('p', [
			{ text: 'a ' },
			{ text: 'bold', bold: true },
			{ text: ' ' },
			{ text: 'italic', italic: true },
			{ text: ' ' },
			{ text: 'both', bold: true, italic: true },
			{ text: ' ' },
			{ text: 'docs', href: 'https://example.com/a b' },
			{ text: ' ' },
			{ text: 'bold link', bold: true, href: 'https://example.com' },
		]);
		expect(toMarkdown([block])).toBe('a **bold** *italic* ***both*** [docs](https://example.com/a%20b) [**bold link**](https://example.com)');
	});

	test('keeps surrounding spaces outside the markers', () => {
		expect(toMarkdown([paragraph('p', [{ text: 'x' }, { text: ' bold ', bold: true }, { text: 'y' }])])).toBe('x **bold** y');
	});

	test('merges adjacent runs with the same formatting', () => {
		expect(
			toMarkdown([
				paragraph('p', [
					{ text: 'he', bold: true },
					{ text: 'llo', bold: true },
				]),
			])
		).toBe('**hello**');
	});

	test('escapes Markdown syntax in text', () => {
		expect(toMarkdown([paragraph('p', [{ text: '# not *a* [heading]' }])])).toBe('\\# not \\*a\\* \\[heading\\]');
		expect(toMarkdown([paragraph('p', [{ text: '1. not a list' }])])).toBe('1\\. not a list');
	});

	test('groups consecutive list items into one list', () => {
		const blocks = [item('l1', 'one'), item('l2', 'two'), paragraph('p', [{ text: 'after' }]), item('l3', 'three')];
		expect(toMarkdown(blocks)).toBe('- one\n- two\n\nafter\n\n- three');
	});

	test('renders a table with the first row as header and pads short rows', () => {
		const block: Block = {
			id: 't',
			page: 1,
			type: 'table',
			rows: [[[{ text: 'Name' }], [{ text: 'Value', bold: true }]], [[{ text: 'a|b' }]]],
		};
		expect(toMarkdown([block])).toBe('| Name | **Value** |\n| --- | --- |\n| a\\|b |  |');
	});

	test('renders a figure with its description', () => {
		const block: Block = { id: 'f', page: 1, type: 'figure', assetKey: 'private/figures/f 1.png', description: 'Revenue\nby month' };
		expect(toMarkdown([block])).toBe('![Revenue by month](private/figures/f%201.png)');
	});

	test('collapses line breaks inside a block', () => {
		expect(toMarkdown([item('l', 'first\nsecond')])).toBe('- first second');
	});

	test('skips empty headings, paragraphs and tables', () => {
		const blocks: Block[] = [
			{ id: 'h', page: 1, type: 'heading', level: 1, content: [] },
			paragraph('p', [{ text: '  ' }]),
			{ id: 't', page: 1, type: 'table', rows: [] },
			paragraph('q', [{ text: 'kept' }]),
		];
		expect(toMarkdown(blocks)).toBe('kept');
	});
});
