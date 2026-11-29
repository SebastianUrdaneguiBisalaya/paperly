/**
 * `@paperly/pdf`: a fully typed, memory-conscious PDF service on top of pdf.js,
 * validated with Zod.
 *
 * {@link pdfExtractor} is the entry point of the pipeline: it implements the
 * `@paperly/blocks` `DocumentExtractor` contract and delivers one unit per
 * page (blocks for digital pages, a PNG render for scanned ones). Lower level,
 * {@link PdfDocument} loads a file once and processes pages one at a time
 * through awaited callbacks, and {@link toBlocks} converts a digital page.
 * Every error is returned as a result; nothing is thrown.
 *
 * @example
 * ```ts
 * import { pdfExtractor } from '@paperly/pdf';
 *
 * const result = await pdfExtractor.extract({ data: bytes }, async unit => save(documentId, unit));
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * ```
 *
 * @packageDocumentation
 */

export { PdfDocument } from './document/document';
export { PdfError, type PdfErrorCode, type PdfErrorOptions } from './errors';
export { pdfExtractor, VISION_RENDER_WIDTH } from './extractor/pdf-extractor';
export { renderThumbnail, THUMBNAIL_CONTENT_TYPE, THUMBNAIL_QUALITY, THUMBNAIL_WIDTH, type Thumbnail } from './render/render-thumbnail';
export { DEFAULT_MAX_IMAGE_SIZE } from './schemas';
export { bodyFontSize, countFontSizes, type FontSizeHistogram } from './to-blocks/font-size';
export { type PageBlocks, type ToBlocksOptions, toBlocks } from './to-blocks/to-blocks';
export type * from './types';
