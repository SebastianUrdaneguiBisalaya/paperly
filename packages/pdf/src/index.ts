/**
 * `@paperly/pdf`: a fully typed PDF extraction service backed by pdf-parse and validated with Zod.
 *
 * Extracts text (optionally with Markdown hyperlinks), tables, embedded images,
 * page renders (for charts and vector graphics) and document information
 * (metadata, outline, permissions, links). The file is parsed once and shared
 * by every extraction. Every error is returned as a {@link PdfResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { PdfDocument } from '@paperly/pdf';
 *
 * const result = await PdfDocument.extract(await Bun.file('report.pdf').bytes(), {
 * 	text: true,
 * 	tables: true,
 * 	images: { imageThreshold: 120 },
 * });
 *
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * result.data.text.text; // full text
 * result.data.tables.mergedTables; // string[][][]
 * result.data.images.pages; // PNG bytes per page
 * ```
 *
 * @packageDocumentation
 */

export { PdfDocument } from './document';
export { PdfError, type PdfErrorCode, type PdfErrorOptions } from './errors';
export type * from './types';
