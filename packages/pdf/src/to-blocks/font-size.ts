/**
 * Finds the body font size of a document: the size used by most characters.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** Character counts per font size (rounded to half points). */
export type FontSizeHistogram = Map<number, number>;

/** Adds the characters of a page to `histogram`, by font size. Reads only the text layer. */
export async function countFontSizes(page: PDFPageProxy, histogram: FontSizeHistogram): Promise<void> {
	const content = await page.getTextContent();
	for (const item of content.items) {
		if (!('str' in item)) continue;
		const characters = item.str.replace(/\s/g, '').length;
		if (characters === 0) continue;
		const size = Math.round(Math.abs(item.transform[3] ?? 0) * 2) / 2;
		if (size > 0) histogram.set(size, (histogram.get(size) ?? 0) + characters);
	}
}

/** The most used font size, or `fallback` when the histogram is empty. Ties go to the smaller size. */
export function bodyFontSize(histogram: FontSizeHistogram, fallback = 12): number {
	let best: { count: number; size: number } | null = null;
	for (const [size, count] of histogram) {
		if (!best || count > best.count || (count === best.count && size < best.size)) best = { count, size };
	}
	return best?.size ?? fallback;
}
