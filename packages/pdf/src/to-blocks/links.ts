/**
 * Reads `Link` annotations and applies them to text runs.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { z } from 'zod';
import type { TextRun } from './text-runs';

/** An external link area of the page, in PDF points. */
export interface LinkArea {
	readonly href: string;
	readonly rect: readonly [number, number, number, number];
}

/** A text run, optionally linked. */
export interface LinkedRun extends TextRun {
	readonly href?: string;
}

/** A `Link` annotation as reported by pdf.js (untyped upstream). Internal links (no `url`) are skipped. */
const linkAnnotationSchema = z.object({
	rect: z.tuple([z.number(), z.number(), z.number(), z.number()]),
	subtype: z.literal('Link'),
	url: z.url(),
});

/** Reads the external links of a page. */
export async function readLinks(page: PDFPageProxy): Promise<LinkArea[]> {
	const annotations = await page.getAnnotations({ intent: 'display' });
	return annotations.flatMap(annotation => {
		const parsed = linkAnnotationSchema.safeParse(annotation);
		if (!parsed.success) return [];
		const [x1, y1, x2, y2] = parsed.data.rect;
		const rect: LinkArea['rect'] = [Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2)];
		return [{ href: parsed.data.url, rect }];
	});
}

/**
 * Attaches links to the runs they cover. A run covered only in part is split
 * where the link starts and ends, estimating character positions from the
 * run width and snapping to word boundaries.
 */
export function applyLinks(runs: readonly TextRun[], links: readonly LinkArea[]): LinkedRun[] {
	if (links.length === 0) return [...runs];
	return runs.flatMap(run => {
		const link = links.find(area => verticalHit(run, area) && area.rect[2] > run.x && area.rect[0] < run.x + run.width);
		if (!link) return [run];
		const [x1, , x2] = link.rect;
		const center = run.x + run.width / 2;
		if (x1 <= run.x + 0.5 && x2 >= run.x + run.width - 0.5) return [{ ...run, href: link.href }];
		if (run.text.length < 2) return center >= x1 && center <= x2 ? [{ ...run, href: link.href }] : [run];
		return splitRun(run, link);
	});
}

function verticalHit(run: TextRun, { rect: [, y1, , y2] }: LinkArea): boolean {
	const middle = run.y + run.size * 0.3;
	return middle >= y1 && middle <= y2;
}

/** Splits a run into up to three parts: before, inside and after the link. */
function splitRun(run: TextRun, link: LinkArea): LinkedRun[] {
	const [x1, , x2] = link.rect;
	const perChar = run.width / run.text.length;
	const start = snapToWord(run.text, Math.round((Math.max(x1, run.x) - run.x) / perChar), -1);
	const end = snapToWord(run.text, Math.round((Math.min(x2, run.x + run.width) - run.x) / perChar), 1);
	if (end <= start) return [run];

	const part = (from: number, to: number, href?: string): LinkedRun[] =>
		from < to ? [{ ...run, text: run.text.slice(from, to), width: (to - from) * perChar, x: run.x + from * perChar, ...(href ? { href } : {}) }] : [];
	return [...part(0, start), ...part(start, end, link.href), ...part(end, run.text.length)];
}

/** Moves an index to the nearest word boundary: backwards for a start (`-1`), forwards for an end (`1`). */
function snapToWord(text: string, index: number, direction: -1 | 1): number {
	let position = Math.min(Math.max(index, 0), text.length);
	if (direction === -1) {
		while (position > 0 && /\S/.test(text[position - 1] ?? '') && /\S/.test(text[position] ?? '')) position--;
		while (position < text.length && /\s/.test(text[position] ?? '')) position++;
	} else {
		while (position < text.length && /\S/.test(text[position - 1] ?? '') && /\S/.test(text[position] ?? '')) position++;
		while (position > 0 && /\s/.test(text[position - 1] ?? '')) position--;
	}
	return position;
}
