/**
 * Types of the extraction contract. Every input format (PDF today; Word,
 * PowerPoint or Markdown later) implements {@link DocumentExtractor}, so the
 * rest of the pipeline never depends on the format.
 *
 * @module
 */

import type { z } from 'zod';
import type { ExtractionError } from './errors';
import type { extractedAssetSchema, extractedUnitSchema, extractionSourceSchema, extractionSummarySchema } from './schemas';

/** Where the document comes from: `{ data }` (bytes) or `{ url }` (e.g. a presigned S3 GET). */
export type ExtractionSource = z.input<typeof extractionSourceSchema>;

/** An image found in a unit, to be stored and described. */
export type ExtractedAsset = z.output<typeof extractedAssetSchema>;

/** The output of one unit: a page, a slide or a section. */
export type ExtractedUnit = z.output<typeof extractedUnitSchema>;

/** What a finished extraction reports. */
export type ExtractionSummary = z.output<typeof extractionSummarySchema>;

/** Receives each unit; it is awaited before the next unit is extracted. */
export type UnitCallback = (unit: ExtractedUnit) => void | Promise<void>;

/** A successful extraction step carrying its data. */
export interface ExtractionSuccess<T> {
	readonly data: T;
	readonly ok: true;
}

/** A failed extraction step carrying a typed {@link ExtractionError}. */
export interface ExtractionFailure {
	readonly error: ExtractionError;
	readonly ok: false;
}

/** The outcome of an extraction. Errors are returned, never thrown. */
export type ExtractionResult<T> = ExtractionSuccess<T> | ExtractionFailure;

/**
 * Converts one document format into units of blocks.
 *
 * @example
 * ```ts
 * const extractors: Record<string, DocumentExtractor> = { 'application/pdf': pdfExtractor };
 *
 * const extractor = extractors[document.contentType];
 * const result = await extractor.extract({ url: presignedUrl }, async unit => {
 * 	if (unit.needsVision) await queueVision(document.id, unit.unit, unit.needsVision);
 * 	else await saveBlocks(document.id, unit.blocks);
 * 	await uploadAssets(document.id, unit.assets);
 * });
 * if (result.ok) await setUnitCount(document.id, result.data.unitCount);
 * ```
 */
export interface DocumentExtractor {
	/** The MIME types this extractor handles, e.g. `['application/pdf']`. */
	readonly contentTypes: readonly string[];
	/**
	 * Extracts the document unit by unit. `onUnit` is awaited before the next
	 * unit, so nothing accumulates in memory.
	 *
	 * @returns The unit count, or an {@link ExtractionError}.
	 */
	extract(source: ExtractionSource, onUnit: UnitCallback): Promise<ExtractionResult<ExtractionSummary>>;
}
