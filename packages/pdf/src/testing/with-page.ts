/**
 * Test helper: runs a function on each page of a generated PDF.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PdfDocument } from '../document/document';
import { buildPdf, type FixturePage } from './fixtures';

/** Opens a generated PDF, calls `visit` for each page in order and closes it. */
export async function withPages<T>(pages: readonly FixturePage[], visit: (page: PDFPageProxy) => Promise<T>): Promise<T[]> {
	const opened = await PdfDocument.open(buildPdf(pages));
	if (!opened.ok) throw opened.error;
	const results: T[] = [];
	const result = await opened.data.eachPage(async ({ page }) => {
		results.push(await visit(page));
	});
	await opened.data.close();
	if (!result.ok) throw result.error;
	return results;
}
