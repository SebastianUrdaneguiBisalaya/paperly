/**
 * Turns a page selection into page numbers.
 *
 * @module
 */

import type { z } from 'zod';
import { PdfError } from '../errors';
import type { pageSelectionSchema } from '../schemas';

/**
 * Resolves a parsed page selection against the page count. `first` and `last`
 * are clamped to the document; explicit pages and ranges must exist.
 *
 * @returns The page numbers in processing order, or a `validation_error`.
 */
export function pageNumbers(selection: z.output<typeof pageSelectionSchema> | undefined, pageCount: number): number[] | PdfError {
	if (!selection) return range(1, pageCount);
	if ('first' in selection) return range(1, Math.min(selection.first, pageCount));
	if ('last' in selection) return range(Math.max(1, pageCount - selection.last + 1), pageCount);

	const pages = 'from' in selection ? range(selection.from, selection.to) : [...selection];
	const missing = pages.filter(page => page > pageCount);
	if (missing.length === 0) return pages;
	return new PdfError('validation_error', 'Invalid page selection.', {
		issues: [`pages: Page ${missing[0]} does not exist; the document has ${pageCount} page${pageCount === 1 ? '' : 's'}.`],
	});
}

function range(from: number, to: number): number[] {
	return Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);
}
