/**
 * Reads the positioned, styled text runs of a page.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { z } from 'zod';

/** A run of text with one font, in PDF points (origin at the bottom-left). */
export interface TextRun {
	readonly bold: boolean;
	readonly italic: boolean;
	/** Font size in points. */
	readonly size: number;
	readonly text: string;
	readonly width: number;
	/** Left edge. */
	readonly x: number;
	/** Baseline. */
	readonly y: number;
}

/** Font details pdf.js exposes with `fontExtraProperties` (untyped upstream). */
const fontSchema = z.object({
	bold: z.boolean().optional().catch(undefined),
	italic: z.boolean().optional().catch(undefined),
	name: z.string().optional().catch(undefined),
});

/** Widest whitespace run, in font sizes, still read as a space between words. */
const MAX_SPACE_WIDTH = 1;

const BOLD_NAME = /bold|black|heavy|semibold|demibold|extrabold|ultrabold/i;
const ITALIC_NAME = /italic|oblique|slanted/i;

/**
 * Returns the non-empty, horizontal text runs of a page. Fonts are resolved
 * after the operator list is loaded, which is when pdf.js shares them.
 */
export async function readTextRuns(page: PDFPageProxy): Promise<TextRun[]> {
	const content = await page.getTextContent();
	await page.getOperatorList();

	const styles = new Map<string, { readonly bold: boolean; readonly italic: boolean }>();
	const styleOf = (fontName: string) => {
		const cached = styles.get(fontName);
		if (cached) return cached;
		const parsed = fontSchema.safeParse(page.commonObjs.has(fontName) ? page.commonObjs.get(fontName) : {});
		const font = parsed.success ? parsed.data : {};
		const style = { bold: Boolean(font.bold) || BOLD_NAME.test(font.name ?? ''), italic: Boolean(font.italic) || ITALIC_NAME.test(font.name ?? '') };
		styles.set(fontName, style);
		return style;
	};

	return content.items.flatMap(item => {
		if (!('str' in item) || item.str === '' || item.width <= 0) return [];
		const [a = 0, b = 0, c = 0, d = 0, x = 0, y = 0] = item.transform;
		// Rotated or vertical text is skipped: it has no place in a left-to-right reading order.
		if (Math.abs(b) > 0.01 || Math.abs(c) > 0.01 || a <= 0) return [];
		const size = Math.abs(d) || item.height;
		// pdf.js fills gaps with synthetic spaces; one wider than a word gap is a column gutter, not a space.
		if (item.str.trim() === '') return item.width <= size * MAX_SPACE_WIDTH ? [{ bold: false, italic: false, size, text: ' ', width: item.width, x, y }] : [];
		return [{ ...styleOf(item.fontName), size, text: item.str, width: item.width, x, y }];
	});
}
