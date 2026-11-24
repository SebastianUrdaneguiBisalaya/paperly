/**
 * Converts a digital page to `@paperly/blocks` blocks deterministically,
 * without AI.
 *
 * @module
 */

import type { Block, BoundingBox, ExtractedAsset, Inline } from '@paperly/blocks';
import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { pageImages } from '../images/page-images';
import { toPng } from '../images/to-png';
import type { Matrix } from '../schemas';
import { type DetectedTable, detectTables } from '../tables/detect-tables';
import { type Box, groupLines, type Line, readingOrder } from './layout';
import { applyLinks, type LinkedRun, readLinks } from './links';
import { readTextRuns } from './text-runs';

/** Options of {@link toBlocks}. */
export interface ToBlocksOptions {
	/** The body font size of the document; larger text becomes headings. See `bodyFontSize`. */
	readonly bodyFontSize: number;
	/** Images narrower or shorter than this many pixels are skipped. Default `80`. */
	readonly minImageSize?: number;
}

/** The blocks of a page and the images its `figure` blocks reference. */
export interface PageBlocks {
	readonly assets: readonly ExtractedAsset[];
	readonly blocks: readonly Block[];
}

/** Heading levels by font size relative to the body size, largest first. */
const HEADING_RATIOS: readonly (readonly [ratio: number, level: 1 | 2 | 3])[] = [
	[1.6, 1],
	[1.3, 2],
	[1.15, 3],
];

const BULLET = /^\s*[•◦▪▫‣⁃●○■□►▸–—*·-](?=\s|$)\s*/;
const NUMBERING = /^\s*\(?(?:\d{1,3}|[a-z]|[ivxlcdm]{1,6})[.)](?=\s|$)/i;

type Item = (Line<LinkedRun> & { readonly kind: 'line' }) | (Box & { readonly kind: 'table'; readonly rows: DetectedTable['rows'] }) | (Box & { readonly assetId: string; readonly kind: 'figure' });

interface Draft {
	readonly level?: 1 | 2 | 3;
	readonly lines: Line<LinkedRun>[];
	/** Left edge of a list item's marker. */
	readonly markerX?: number;
	readonly type: 'heading' | 'paragraph' | 'list_item';
}

/**
 * Converts a digital page to blocks: exact text from the text layer, headings
 * by font size, bold and italic from font names, links from `Link`
 * annotations, lists from bullets or numbering plus indentation, ruled tables
 * and figures, in column-aware reading order. Lines drawn under text are ignored.
 *
 * Every block has a `bbox` (PDF points) to highlight it on the original page.
 * Block ids are `p{page}-b{index}`; figure assets are `p{page}-i{index}` and
 * `figure` blocks reference them through `assetKey`, with an empty description.
 *
 * @example
 * ```ts
 * await pdf.eachPage(async ({ page }) => save(await toBlocks(page, { bodyFontSize: 11 })));
 * ```
 */
export async function toBlocks(page: PDFPageProxy, { bodyFontSize, minImageSize = 80 }: ToBlocksOptions): Promise<PageBlocks> {
	const pageNumber = page.pageNumber;
	const tables = await detectTables(page);
	const runs = (await readTextRuns(page)).filter(run => !tables.some(table => contains(table.bbox, run.x + run.width / 2, run.y + run.size * 0.3)));
	const lines = groupLines(applyLinks(runs, await readLinks(page)));

	const assets: ExtractedAsset[] = [];
	const figures: Item[] = [];
	for await (const { image, transform } of pageImages(page)) {
		if (image.width < minImageSize || image.height < minImageSize) continue;
		const png = await toPng(image);
		if (!png) continue;
		const id = `p${pageNumber}-i${assets.length}`;
		assets.push({ height: image.height, id, png, width: image.width });
		figures.push({ ...boxOf(transform), assetId: id, kind: 'figure' });
	}

	const items: Item[] = [
		...lines.map((line): Item => ({ ...line, kind: 'line' })),
		...tables.map(({ bbox: [x1, y1, x2, y2], rows }): Item => ({ bottom: y1, kind: 'table', rows, top: y2, x1, x2 })),
		...figures,
	];

	const blocks: Block[] = [];
	const id = () => `p${pageNumber}-b${blocks.length}`;
	let draft: Draft | null = null;
	const flush = () => {
		if (draft) blocks.push(toBlock(draft, id(), pageNumber));
		draft = null;
	};

	for (const item of readingOrder(items)) {
		if (item.kind === 'table') {
			flush();
			blocks.push({ bbox: bboxOf([item]), id: id(), page: pageNumber, rows: item.rows.map(row => row.map(cell => (cell ? [{ text: cell }] : []))), type: 'table' });
		} else if (item.kind === 'figure') {
			flush();
			blocks.push({ assetKey: item.assetId, bbox: bboxOf([item]), description: '', id: id(), page: pageNumber, type: 'figure' });
		} else {
			const next = place(draft, item, bodyFontSize);
			if (next !== draft) flush();
			draft = next;
		}
	}
	flush();
	return { assets, blocks };
}

/** Adds a line to the current draft, or starts a new draft for it. */
function place(draft: Draft | null, line: Line<LinkedRun>, bodySize: number): Draft {
	const level = headingLevel(line.size, bodySize);
	const previous = draft?.lines.at(-1);
	const continues = previous !== undefined && follows(previous, line);

	if (level) {
		if (draft?.type === 'heading' && draft.level === level && continues) return appendLine(draft, line);
		return { level, lines: [line], type: 'heading' };
	}
	if (isListMarker(line)) return { lines: [line], markerX: line.x1, type: 'list_item' };
	if (draft?.type === 'list_item' && continues && line.x1 > (draft.markerX ?? 0) + line.size * 0.5) return appendLine(draft, line);
	if (draft?.type === 'paragraph' && continues && Math.abs((previous?.size ?? 0) - line.size) <= 0.5) return appendLine(draft, line);
	return { lines: [line], type: 'paragraph' };
}

function appendLine(draft: Draft, line: Line<LinkedRun>): Draft {
	draft.lines.push(line);
	return draft;
}

/** Whether `line` is the next line of the same block: just below `previous`, with normal leading. */
function follows(previous: Line<LinkedRun>, line: Line<LinkedRun>): boolean {
	const drop = previous.y - line.y;
	return drop > 0 && drop <= Math.max(previous.size, line.size) * 1.7;
}

function headingLevel(size: number, bodySize: number): 1 | 2 | 3 | null {
	const ratio = size / bodySize;
	return HEADING_RATIOS.find(([minimum]) => ratio >= minimum)?.[1] ?? null;
}

function isListMarker(line: Line<LinkedRun>): boolean {
	const first = line.runs[0]?.text ?? '';
	return BULLET.test(first) || NUMBERING.test(first);
}

/** Turns a draft into a block, stripping bullet glyphs (numbering is kept as text). */
function toBlock(draft: Draft, id: string, page: number): Block {
	const runs = draft.lines.map((line, index) => {
		if (index > 0 || draft.type !== 'list_item') return line.runs;
		const [first, ...rest] = line.runs;
		if (!first || !BULLET.test(first.text)) return line.runs;
		const text = first.text.replace(BULLET, '');
		return text ? [{ ...first, text }, ...rest] : rest;
	});
	const content = toInlines(runs);
	const bbox = bboxOf(draft.lines);
	if (draft.type === 'heading') return { bbox, content, id, level: draft.level ?? 3, page, type: 'heading' };
	return { bbox, content, id, page, type: draft.type };
}

/** Joins lines with spaces (undoing end-of-line hyphenation) and merges runs with the same formatting. */
export function toInlines(lines: readonly (readonly LinkedRun[])[]): Inline[] {
	const inlines: Inline[] = [];
	const push = (run: LinkedRun, text: string) => {
		const inline: Inline = { text, ...(run.bold ? { bold: true } : {}), ...(run.italic ? { italic: true } : {}), ...(run.href ? { href: run.href } : {}) };
		const last = inlines.at(-1);
		if (last && Boolean(last.bold) === Boolean(inline.bold) && Boolean(last.italic) === Boolean(inline.italic) && last.href === inline.href)
			inlines[inlines.length - 1] = { ...last, text: last.text + text };
		else inlines.push(inline);
	};
	const endsWithSpace = () => /\s$/.test(inlines.at(-1)?.text ?? ' ');

	lines.forEach((runs, lineIndex) => {
		runs.forEach((run, runIndex) => {
			const previous = runIndex > 0 ? runs[runIndex - 1] : null;
			let text = run.text;
			if (lineIndex > 0 && runIndex === 0) {
				const last = inlines.at(-1);
				if (last && /\p{L}-$/u.test(last.text) && /^\p{Ll}/u.test(text)) inlines[inlines.length - 1] = { ...last, text: last.text.slice(0, -1) };
				else if (!endsWithSpace()) text = ` ${text.trimStart()}`;
			} else if (previous && run.x - (previous.x + previous.width) > previous.size * 0.15 && !endsWithSpace() && !/^\s/.test(text)) {
				text = ` ${text}`;
			}
			push(run, text);
		});
	});
	return inlines.map(inline => ({ ...inline, text: inline.text.replace(/\s+/g, ' ') })).filter(inline => inline.text !== '');
}

/** The smallest box around `boxes`, rounded to hundredths of a point. */
function bboxOf(boxes: readonly Box[]): BoundingBox {
	const round = (value: number) => Math.round(value * 100) / 100;
	return [
		round(Math.min(...boxes.map(box => box.x1))),
		round(Math.min(...boxes.map(box => box.bottom))),
		round(Math.max(...boxes.map(box => box.x2))),
		round(Math.max(...boxes.map(box => box.top))),
	];
}

function contains([x1, y1, x2, y2]: readonly [number, number, number, number], x: number, y: number): boolean {
	return x >= x1 && x <= x2 && y >= y1 && y <= y2;
}

/** The page box of an image: the unit square mapped by its transform. */
function boxOf([a, b, c, d, e, f]: Matrix): Box {
	const xs = [e, a + e, c + e, a + c + e];
	const ys = [f, b + f, d + f, b + d + f];
	return { bottom: Math.min(...ys), top: Math.max(...ys), x1: Math.min(...xs), x2: Math.max(...xs) };
}
