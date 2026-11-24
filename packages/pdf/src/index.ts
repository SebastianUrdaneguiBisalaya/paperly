/**
 * `@paperly/pdf`: a fully typed, memory-conscious PDF service on top of pdf.js,
 * validated with Zod.
 *
 * The document is loaded once. Pages are processed one at a time and delivered
 * through awaited callbacks (`eachPage`, `eachImage`, `eachRender`), so results
 * never pile up in memory. `analyzePages` tells digital pages from scanned ones.
 * Every error is returned as a {@link PdfResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { PdfDocument } from '@paperly/pdf';
 *
 * const opened = await PdfDocument.open(bytes, { maxImageSize: 16_000_000 });
 * if (!opened.ok) return console.error(opened.error.code, opened.error.issues);
 *
 * const pdf = opened.data;
 * try {
 * 	const analysis = await pdf.analyzePages();
 * 	await pdf.eachImage(({ pageNumber, index, png }) => save(pageNumber, index, png));
 * } finally {
 * 	await pdf.close();
 * }
 * ```
 *
 * @packageDocumentation
 */

export { PdfDocument } from './document/document';
export { PdfError, type PdfErrorCode, type PdfErrorOptions } from './errors';
export { pdfExtractor, VISION_RENDER_WIDTH } from './extractor/pdf-extractor';
export { DEFAULT_MAX_IMAGE_SIZE, MAX_RENDER_SCALE, MAX_RENDER_WIDTH } from './schemas';
export { bodyFontSize, countFontSizes, type FontSizeHistogram } from './to-blocks/font-size';
export { type PageBlocks, type ToBlocksOptions, toBlocks } from './to-blocks/to-blocks';
export type * from './types';
