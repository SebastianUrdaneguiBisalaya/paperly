/**
 * Classifies a page as `digital` (usable text layer) or `scanned` (needs a
 * vision model).
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { coverage, paintedImages } from '../operators/painted-images';
import type { PageAnalysis } from '../types';

/** The thresholds used to classify a page. */
export interface AnalyzeThresholds {
	readonly imageCoverageThreshold: number;
	readonly invalidCharThreshold: number;
}

/**
 * Classifies a page, in this order:
 * 1. No text → `scanned` (`no_text`).
 * 2. One image covering at least `imageCoverageThreshold` of the page → `scanned` (`full_page_image`).
 * 3. Invalid characters above `invalidCharThreshold` → `scanned` (`unreadable_text`).
 * 4. Otherwise → `digital` (`text`).
 */
export async function analyzePage(page: PDFPageProxy, thresholds: AnalyzeThresholds): Promise<PageAnalysis> {
	const textContent = await page.getTextContent();
	const { invalid, total } = countCharacters(textContent.items.map(item => ('str' in item ? item.str : '')));
	const imageCoverage = Math.max(0, ...paintedImages(await page.getOperatorList()).map(image => coverage(image.transform, page.view)));
	const invalidCharRatio = total === 0 ? 0 : invalid / total;

	const base = { imageCoverage, invalidCharRatio, pageNumber: page.pageNumber, textLength: total };
	if (total === 0) return { ...base, kind: 'scanned', reason: 'no_text' };
	if (imageCoverage >= thresholds.imageCoverageThreshold) return { ...base, kind: 'scanned', reason: 'full_page_image' };
	if (invalidCharRatio > thresholds.invalidCharThreshold) return { ...base, kind: 'scanned', reason: 'unreadable_text' };
	return { ...base, kind: 'digital', reason: 'text' };
}

/** Counts non-whitespace characters and, among them, the invalid ones. */
export function countCharacters(strings: readonly string[]): { readonly invalid: number; readonly total: number } {
	let invalid = 0;
	let total = 0;
	for (const string of strings) {
		for (const char of string) {
			if (/\s/.test(char)) continue;
			total++;
			if (isInvalid(char.codePointAt(0) ?? 0)) invalid++;
		}
	}
	return { invalid, total };
}

/** Replacement character, private-use areas and control characters. */
function isInvalid(codePoint: number): boolean {
	return codePoint === 0xfffd || (codePoint >= 0xe000 && codePoint <= 0xf8ff) || codePoint >= 0xf0000 || codePoint < 0x20 || (codePoint >= 0x7f && codePoint <= 0x9f);
}
