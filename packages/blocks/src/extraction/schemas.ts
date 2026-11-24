/**
 * Zod schemas of the extraction contract shared by every input format.
 * Types are inferred from them in `./types`.
 *
 * @module
 */

import { z } from 'zod';
import { blocksSchema } from '../model/schemas';

const pngSchema = z.custom<Uint8Array>(value => value instanceof Uint8Array && value.byteLength > 0, { error: 'Expected non-empty PNG bytes.' });
const unitNumberSchema = z.int().positive();

/** Where the document comes from: its bytes or a URL (e.g. a presigned S3 GET). */
export const extractionSourceSchema = z.union([
	z.strictObject({ data: z.custom<Uint8Array>(value => value instanceof Uint8Array && value.byteLength > 0, { error: 'Expected non-empty bytes.' }) }),
	z.strictObject({ url: z.url({ protocol: /^https?$/ }) }),
]);

/** An image found in a unit, to be stored and described. Figure blocks reference it by `id`. */
export const extractedAssetSchema = z
	.object({
		/** Identifier unique within the document; `figure` blocks use it as `assetKey` until ingestion sets the S3 key. */
		id: z.string().min(1),
		/** Height in pixels. */
		height: z.int().positive(),
		/** The image as PNG. */
		png: pngSchema,
		/** Width in pixels. */
		width: z.int().positive(),
	})
	.readonly();

/**
 * The output of one unit: a page (PDF), a slide (PPTX) or a section (DOCX,
 * Markdown). A unit either has blocks or needs vision, never both.
 */
export const extractedUnitSchema = z
	.object({
		/** Images to store and describe. */
		assets: z.array(extractedAssetSchema).readonly(),
		/** The unit's blocks in reading order. Empty when `needsVision` is set. */
		blocks: blocksSchema,
		/** PNG render of a unit without a usable text layer, to be read by a vision model; otherwise `null`. */
		needsVision: pngSchema.nullable(),
		/** The 1-based unit number. */
		unit: unitNumberSchema,
	})
	.readonly()
	.refine(value => value.blocks.every(block => block.page === value.unit), { error: 'Every block must belong to the unit.', path: ['blocks'] })
	.refine(value => value.needsVision === null || value.blocks.length === 0, { error: 'A unit that needs vision has no blocks.', path: ['blocks'] });

/** What a finished extraction reports. */
export const extractionSummarySchema = z
	.object({
		/** Total number of units in the document. */
		unitCount: z.int().nonnegative(),
	})
	.readonly();
