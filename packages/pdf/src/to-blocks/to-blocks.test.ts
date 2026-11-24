import { describe, expect, test } from 'bun:test';
import { blocksSchema } from '@paperly/blocks';
import { PdfDocument } from '../document/document';
import { buildPdf, type FixturePage } from '../testing/fixtures';
import { bodyFontSize, countFontSizes, type FontSizeHistogram } from './font-size';
import { type PageBlocks, toBlocks } from './to-blocks';

/** Converts every page of a generated PDF, computing the body size like the extractor does. */
async function convert(...pages: FixturePage[]): Promise<PageBlocks[]> {
	const opened = await PdfDocument.open(buildPdf(pages));
	if (!opened.ok) throw opened.error;
	const pdf = opened.data;
	const histogram: FontSizeHistogram = new Map();
	await pdf.eachPage(({ page }) => countFontSizes(page, histogram));
	const output: PageBlocks[] = [];
	const result = await pdf.eachPage(async ({ page }) => {
		output.push(await toBlocks(page, { bodyFontSize: bodyFontSize(histogram) }));
	});
	await pdf.close();
	if (!result.ok) throw result.error;
	return output;
}

/** A compact view of blocks: `[type, text]`, with headings as `h{level}`. */
function outline({ blocks }: PageBlocks): (readonly [string, string])[] {
	return blocks.map(block => {
		if (block.type === 'heading') return [`h${block.level}`, block.content.map(inline => inline.text).join('')];
		if (block.type === 'paragraph' || block.type === 'list_item') return [block.type, block.content.map(inline => inline.text).join('')];
		if (block.type === 'table') return ['table', block.rows.map(row => row.map(cell => cell.map(inline => inline.text).join('')).join('|')).join('/')];
		return ['figure', block.assetKey];
	});
}

const body = (y: number, text: string, x = 72) => ({ runs: [{ text }], x, y });

describe('toBlocks', () => {
	test('detects headings by size and joins paragraph lines', async () => {
		const [page] = await convert({
			lines: [
				{ runs: [{ text: 'Annual Report' }], size: 24, x: 72, y: 740 },
				{ runs: [{ text: 'Overview' }], size: 16, x: 72, y: 700 },
				body(680, 'Revenue grew across every region and the'),
				body(666, 'company opened two new offices.'),
				body(630, 'A second paragraph after a gap.'),
				{ runs: [{ text: 'Details' }], size: 14, x: 72, y: 600 },
				body(580, 'Closing words.'),
			],
		});

		expect(page && outline(page)).toEqual([
			['h1', 'Annual Report'],
			['h2', 'Overview'],
			['paragraph', 'Revenue grew across every region and the company opened two new offices.'],
			['paragraph', 'A second paragraph after a gap.'],
			['h3', 'Details'],
			['paragraph', 'Closing words.'],
		]);
		expect(blocksSchema.safeParse(page?.blocks).success).toBe(true);
		expect(page?.blocks.map(block => block.id)).toEqual(['p1-b0', 'p1-b1', 'p1-b2', 'p1-b3', 'p1-b4', 'p1-b5']);
	});

	test('keeps bold, italic and links as inline formatting', async () => {
		const [page] = await convert({
			lines: [
				{ runs: [{ text: 'Revenue grew ' }, { bold: true, text: 'strongly' }, { text: ' this ' }, { italic: true, text: 'year' }, { text: ' overall.' }], x: 72, y: 700 },
				{
					runs: [{ text: 'See ' }, { link: 'https://example.com/report', text: 'our site' }, { text: ' or ' }, { bold: true, italic: true, text: 'both' }, { text: ' styles.' }],
					x: 72,
					y: 686,
				},
			],
		});

		const paragraph = page?.blocks[0];
		expect(paragraph?.type).toBe('paragraph');
		if (paragraph?.type !== 'paragraph') return;
		expect(paragraph.content).toEqual([
			{ text: 'Revenue grew ' },
			{ bold: true, text: 'strongly' },
			{ text: ' this ' },
			{ italic: true, text: 'year' },
			{ text: ' overall. See ' },
			{ href: 'https://example.com/report', text: 'our site' },
			{ text: ' or ' },
			{ bold: true, italic: true, text: 'both' },
			{ text: ' styles.' },
		]);
	});

	test('splits a run covered in part by a link at word boundaries', async () => {
		const [page] = await convert({ lines: [{ runs: [{ text: 'Visit ' }, { link: 'https://example.com', text: 'example dot com' }, { text: ' today' }], x: 72, y: 700 }] });

		expect(page?.blocks[0]).toMatchObject({ content: [{ text: 'Visit ' }, { href: 'https://example.com/', text: 'example dot com' }, { text: ' today' }] });
	});

	test('detects bullet and numbered lists with indented continuations', async () => {
		const [page] = await convert({
			lines: [
				body(700, 'Shopping list:'),
				body(680, '- Apples from the market'),
				body(666, 'that are fresh', 84),
				body(652, '* Pears'),
				body(638, '1. First step'),
				body(624, '2) Second step'),
				body(600, 'After the list.'),
			],
		});

		expect(page && outline(page)).toEqual([
			['paragraph', 'Shopping list:'],
			['list_item', 'Apples from the market that are fresh'],
			['list_item', 'Pears'],
			['list_item', '1. First step'],
			['list_item', '2) Second step'],
			['paragraph', 'After the list.'],
		]);
	});

	test('reads two columns in order, after a spanning title', async () => {
		const [page] = await convert({
			lines: [
				{ runs: [{ text: 'A title that spans both columns of the page' }], size: 20, x: 72, y: 740 },
				body(700, 'Left one.'),
				body(686, 'Left two.'),
				body(700, 'Right one.', 330),
				body(686, 'Right two.', 330),
				body(640, 'Left after gap.'),
				body(640, 'Right after gap.', 330),
			],
		});

		expect(page && outline(page)).toEqual([
			['h1', 'A title that spans both columns of the page'],
			['paragraph', 'Left one. Left two.'],
			['paragraph', 'Left after gap.'],
			['paragraph', 'Right one. Right two.'],
			['paragraph', 'Right after gap.'],
		]);
	});

	test('emits ruled tables once, without duplicating their text', async () => {
		const [page] = await convert({
			lines: [{ runs: [{ text: 'Results' }], size: 20, x: 72, y: 700 }, body(400, 'Below the table.')],
			table: [
				['Name', 'Score'],
				['Ana', '9'],
			],
		});

		expect(page && outline(page)).toEqual([
			['h1', 'Results'],
			['table', 'Name|Score/Ana|9'],
			['paragraph', 'Below the table.'],
		]);
	});

	test('places figures in reading order and returns their PNG assets', async () => {
		const [page] = await convert({ figure: { height: 150, width: 200, x: 72, y: 500 }, lines: [body(700, 'Above the chart.'), body(450, 'Below the chart.')] });

		expect(page && outline(page)).toEqual([
			['paragraph', 'Above the chart.'],
			['figure', 'p1-i0'],
			['paragraph', 'Below the chart.'],
		]);
		expect(page?.assets.map(asset => [asset.id, asset.width, asset.height])).toEqual([['p1-i0', 100, 100]]);
		expect(page?.blocks[1]).toMatchObject({ description: '', type: 'figure' });
	});

	test('ignores lines drawn under text', async () => {
		const [page] = await convert({ lines: [body(700, 'Plain text above.')], underlined: 'Underlined words' });

		expect(page && outline(page)).toEqual([
			['paragraph', 'Plain text above.'],
			['paragraph', 'Underlined words'],
		]);
		expect(page?.blocks[1]).toMatchObject({ content: [{ text: 'Underlined words' }] });
	});
});

describe('toBlocks bounding boxes', () => {
	test('every block gets a bbox that contains its content', async () => {
		const [page] = await convert({
			figure: { height: 100, width: 100, x: 72, y: 300 },
			lines: [{ runs: [{ text: 'Title' }], size: 24, x: 72, y: 740 }, body(700, 'First line of the paragraph'), body(686, 'and its second line.', 72)],
			table: [['a', 'b']],
		});
		const boxes = Object.fromEntries((page?.blocks ?? []).map(block => [block.type, block.bbox]));

		expect(page?.blocks.every(block => block.bbox !== undefined)).toBe(true);
		const [hx1, hy1, , hy2] = boxes.heading ?? [];
		expect([hx1, (hy1 ?? 0) < 740, (hy2 ?? 0) > 740 + 12]).toEqual([72, true, true]);
		const [px1, py1, px2, py2] = boxes.paragraph ?? [];
		expect([px1, (py1 ?? 0) < 686, (py2 ?? 0) > 700, (px2 ?? 0) > 200]).toEqual([72, true, true, true]);
		expect(boxes.table).toEqual([72, 576, 312, 600]);
		expect(boxes.figure).toEqual([72, 300, 172, 400]);
	});
});

describe('bodyFontSize', () => {
	test('returns the most used size, preferring the smaller one on ties', () => {
		expect(
			bodyFontSize(
				new Map([
					[12, 500],
					[24, 20],
				])
			)
		).toBe(12);
		expect(
			bodyFontSize(
				new Map([
					[11, 100],
					[10, 100],
				])
			)
		).toBe(10);
		expect(bodyFontSize(new Map(), 9)).toBe(9);
	});
});
