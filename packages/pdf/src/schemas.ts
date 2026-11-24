/**
 * Zod schemas for every input accepted by the PDF package, plus the schemas
 * that validate untyped pdf.js output.
 *
 * @module
 */

import { z } from 'zod';

/* -------------------------------------------------------------------------- */
/*                                   Source                                   */
/* -------------------------------------------------------------------------- */

const bytesSchema = z
	.custom<Uint8Array | ArrayBuffer>(value => value instanceof Uint8Array || value instanceof ArrayBuffer, { error: 'Expected a Uint8Array, Buffer or ArrayBuffer.' })
	.refine(bytes => bytes.byteLength > 0, { error: 'The PDF data is empty.' });

const passwordSchema = z.string().min(1, { error: 'The password must not be empty.' }).optional();

/**
 * Wraps the bytes in a plain `Uint8Array` view, so Node `Buffer`s are not
 * copied. pdf.js transfers the view to its worker: do not reuse the bytes
 * while the document is open.
 */
function toView(bytes: Uint8Array | ArrayBuffer): Uint8Array {
	return bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Where the PDF comes from: raw bytes, `{ data, password }` or `{ url, password, httpHeaders }`. */
export const pdfSourceSchema = z.union([
	bytesSchema.transform(data => ({ data: toView(data) })),
	z.strictObject({
		/** The PDF bytes. */
		data: bytesSchema.transform(toView),
		/** Password of an encrypted PDF. */
		password: passwordSchema,
	}),
	z.strictObject({
		/** Extra HTTP headers sent when downloading the PDF (e.g. `Authorization`). */
		httpHeaders: z.record(z.string(), z.string()).optional(),
		/** Password of an encrypted PDF. */
		password: passwordSchema,
		/** An absolute `http(s)` URL of the PDF. */
		url: z.union([z.url({ protocol: /^https?$/ }), z.instanceof(URL)], { error: 'Expected an absolute http(s) URL.' }),
	}),
]);

/** Default `maxImageSize`: 25 megapixels (an A4 page scanned at ~500 DPI), about 100 MB decoded. */
export const DEFAULT_MAX_IMAGE_SIZE = 25_000_000;

/** Options applied when the document is loaded. */
export const openOptionsSchema = z.strictObject({
	/** Images with more pixels than this are not decoded. Default {@link DEFAULT_MAX_IMAGE_SIZE}. */
	maxImageSize: z.int().positive().default(DEFAULT_MAX_IMAGE_SIZE),
});

/* -------------------------------------------------------------------------- */
/*                               Page selection                               */
/* -------------------------------------------------------------------------- */

const pageNumberSchema = z.int({ error: 'Page numbers must be integers.' }).positive({ error: 'Page numbers start at 1.' });

/**
 * Which pages to process:
 * - `[1, 3, 5]`: those pages, in that order.
 * - `{ from: 2, to: 4 }`: an inclusive range.
 * - `{ first: 3 }`: the first N pages.
 * - `{ last: 3 }`: the last N pages.
 */
export const pageSelectionSchema = z.union([
	z.array(pageNumberSchema).min(1, { error: 'Select at least one page.' }).readonly(),
	z.strictObject({ from: pageNumberSchema, to: pageNumberSchema }).refine(range => range.from <= range.to, { error: '"from" must not be greater than "to".', path: ['to'] }),
	z.strictObject({ first: pageNumberSchema }),
	z.strictObject({ last: pageNumberSchema }),
]);

const pagesShape = {
	/** Pages to process. Defaults to every page. */
	pages: pageSelectionSchema.optional(),
};

/* -------------------------------------------------------------------------- */
/*                                 Operations                                 */
/* -------------------------------------------------------------------------- */

/** Options for `PdfDocument.eachPage`. */
export const pageOptionsSchema = z.strictObject(pagesShape);

/** Options for `PdfDocument.eachImage`. */
export const imageOptionsSchema = z.strictObject({
	...pagesShape,
	/** Skip images whose width or height is below this many pixels. Default `80`; `0` keeps all. */
	minSize: z.int().nonnegative().default(80),
});

/** Largest render zoom factor. */
export const MAX_RENDER_SCALE = 4;
/** Largest render width in pixels. */
export const MAX_RENDER_WIDTH = 4096;

/** Options for `PdfDocument.eachRender`. */
export const renderOptionsSchema = z.strictObject({
	...pagesShape,
	/** Target width in pixels; overrides `scale`. At most {@link MAX_RENDER_WIDTH}. */
	desiredWidth: z.int().positive().max(MAX_RENDER_WIDTH).optional(),
	/** Zoom factor: `1` is 72 DPI. Default `1`, at most {@link MAX_RENDER_SCALE}. */
	scale: z.number().positive().max(MAX_RENDER_SCALE).default(1),
});

const ratioSchema = z.number().min(0).max(1);

/** Options for `PdfDocument.analyzePages`. */
export const analyzeOptionsSchema = z.strictObject({
	...pagesShape,
	/** A page with an image covering at least this fraction of its area is `scanned`. Default `0.9`. */
	imageCoverageThreshold: ratioSchema.default(0.9),
	/** A page whose ratio of invalid characters is above this is `scanned`. Default `0.3`. */
	invalidCharThreshold: ratioSchema.default(0.3),
});

/* -------------------------------------------------------------------------- */
/*                            Library output parsing                          */
/* -------------------------------------------------------------------------- */

/** A string field that may be missing or malformed; blank strings become `null`. */
const infoTextSchema = z
	.string()
	.optional()
	.catch(undefined)
	.transform(value => value?.trim() || null);

/** The PDF `Info` dictionary as reported by pdf.js (untyped upstream). */
export const infoDictionarySchema = z
	.object({
		Author: infoTextSchema,
		CreationDate: infoTextSchema,
		Creator: infoTextSchema,
		Keywords: infoTextSchema,
		Language: infoTextSchema,
		ModDate: infoTextSchema,
		PDFFormatVersion: infoTextSchema,
		Producer: infoTextSchema,
		Subject: infoTextSchema,
		Title: infoTextSchema,
	})
	.catch({
		Author: null,
		CreationDate: null,
		Creator: null,
		Keywords: null,
		Language: null,
		ModDate: null,
		PDFFormatVersion: null,
		Producer: null,
		Subject: null,
		Title: null,
	});

/** A 2D affine matrix `[a, b, c, d, e, f]`, as an array or typed array. */
export const matrixSchema = z
	.custom<ArrayLike<number>>(value => (Array.isArray(value) || ArrayBuffer.isView(value)) && 'length' in value && value.length === 6)
	.transform((value): Matrix => [Number(value[0]), Number(value[1]), Number(value[2]), Number(value[3]), Number(value[4]), Number(value[5])]);

/** A 2D affine matrix `[a, b, c, d, e, f]`. */
export type Matrix = readonly [number, number, number, number, number, number];

/** Decoded image data as pdf.js hands it to the renderer (untyped upstream). */
export const decodedImageSchema = z.object({
	data: z.custom<Uint8Array | Uint8ClampedArray>(value => value instanceof Uint8Array || value instanceof Uint8ClampedArray),
	height: z.int().positive(),
	kind: z.int(),
	width: z.int().positive(),
});
