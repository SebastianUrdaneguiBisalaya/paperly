/**
 * Zod schemas for every input accepted by the PDF package. Option names mirror
 * `pdf-parse`'s `ParseParameters`, so parsed options are passed to the library
 * as they are; only page selection and the document source are reshaped.
 *
 * @module
 */

import type { LoadParameters, ParseParameters } from 'pdf-parse';
import { z } from 'zod';

/** The page-related subset of `ParseParameters`. */
export type PageParameters = Pick<ParseParameters, 'first' | 'last' | 'partial'>;

/* -------------------------------------------------------------------------- */
/*                                   Source                                   */
/* -------------------------------------------------------------------------- */

const bytesSchema = z
	.custom<Uint8Array | ArrayBuffer>(value => value instanceof Uint8Array || value instanceof ArrayBuffer, { error: 'Expected a Uint8Array, Buffer or ArrayBuffer.' })
	.refine(bytes => bytes.byteLength > 0, { error: 'The PDF data is empty.' });

const passwordSchema = z.string().min(1, { error: 'The password must not be empty.' }).optional();

/**
 * Wraps the bytes in a plain `Uint8Array` view. This avoids the full copy
 * `pdf-parse` makes for Node `Buffer`s, while pdf.js still copies any view whose
 * offset is not zero, so the caller's memory is never corrupted.
 */
function toView(bytes: Uint8Array | ArrayBuffer): Uint8Array {
	return bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** Hardened defaults applied to every document: never evaluate code embedded in the PDF. */
const SAFE_LOAD_PARAMETERS = { isEvalSupported: false } satisfies LoadParameters;

/** Where the PDF comes from: raw bytes, `{ data, password }` or `{ url, password, httpHeaders }`. */
export const pdfSourceSchema = z
	.union([
		bytesSchema.transform(data => ({ data })),
		z.strictObject({
			/** The PDF bytes. */
			data: bytesSchema,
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
	])
	.transform((source): LoadParameters => ('data' in source ? { ...SAFE_LOAD_PARAMETERS, ...source, data: toView(source.data) } : { ...SAFE_LOAD_PARAMETERS, ...source }));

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
export const pageSelectionSchema = z
	.union([
		z.array(pageNumberSchema).min(1, { error: 'Select at least one page.' }).readonly(),
		z.strictObject({ from: pageNumberSchema, to: pageNumberSchema }).refine(range => range.from <= range.to, { error: '"from" must not be greater than "to".', path: ['to'] }),
		z.strictObject({ first: pageNumberSchema }),
		z.strictObject({ last: pageNumberSchema }),
	])
	.transform((selection): PageParameters => {
		if ('from' in selection) return { first: selection.from, last: selection.to };
		if ('first' in selection || 'last' in selection) return selection;
		return { partial: [...selection] };
	});

const pagesShape = {
	/** Pages to process. Defaults to every page. */
	pages: pageSelectionSchema.optional(),
};

/* -------------------------------------------------------------------------- */
/*                                 Extractors                                 */
/* -------------------------------------------------------------------------- */

const thresholdSchema = z.number().nonnegative();

/** Options for text extraction. */
export const textOptionsSchema = z.strictObject({
	...pagesShape,
	/** String placed between cells of the same line. Default `'\t'`. */
	cellSeparator: z.string().optional(),
	/** Horizontal gap that splits two items into separate cells. Default `7`. */
	cellThreshold: thresholdSchema.optional(),
	/** Keep the text normalization out of pdf.js. Default `false`. */
	disableNormalization: z.boolean().optional(),
	/** Include marked content (tags, MCIDs) in the text items. Default `false`. */
	includeMarkedContent: z.boolean().optional(),
	/** String used to join text items. Default: none. */
	itemJoiner: z.string().optional(),
	/** Insert line breaks when the vertical gap exceeds `lineThreshold`. Default `true`. */
	lineEnforce: z.boolean().optional(),
	/** Vertical gap that starts a new line. Default `4.6`. */
	lineThreshold: thresholdSchema.optional(),
	/** Marker appended after each page; supports `page_number` and `total_number`. */
	pageJoiner: z.string().optional(),
	/** Render hyperlinks as Markdown links: `[text](url)`. Default `false`. */
	parseHyperlinks: z.boolean().optional(),
});

/** Options for table detection. */
export const tableOptionsSchema = z.strictObject(pagesShape);

/** Output encodings shared by images and screenshots. Only bytes by default, to halve memory use. */
const binaryOutputShape = {
	/** Include the PNG bytes. Default `true`. */
	imageBuffer: z.boolean().default(true),
	/** Include a `data:image/png;base64,...` URL. Default `false`. */
	imageDataUrl: z.boolean().default(false),
};

const hasOutput = { error: 'Enable "imageBuffer" or "imageDataUrl".', path: ['imageBuffer'] };

/** Options for embedded image extraction. */
export const imageOptionsSchema = z
	.strictObject({
		...pagesShape,
		...binaryOutputShape,
		/** Skip images whose width or height is at most this many pixels. Default `80`; `0` keeps all. */
		imageThreshold: z.int().nonnegative().optional(),
	})
	.refine(options => options.imageBuffer || options.imageDataUrl, hasOutput);

/** Options for page rendering (useful for charts, diagrams and other vector drawings). */
export const screenshotOptionsSchema = z
	.strictObject({
		...pagesShape,
		...binaryOutputShape,
		/** Target width in pixels; overrides `scale`. */
		desiredWidth: z.int().positive().max(10_000).optional(),
		/** Zoom factor: `1` is the original size. Default `1`. */
		scale: z.number().positive().max(10).optional(),
	})
	.refine(options => options.imageBuffer || options.imageDataUrl, hasOutput);

/** Options for document information. */
export const infoOptionsSchema = z.strictObject({
	...pagesShape,
	/** Collect per-page links, labels and dimensions for the selected pages. Default `false`. */
	parsePageInfo: z.boolean().optional(),
});

/* -------------------------------------------------------------------------- */
/*                                   Extract                                  */
/* -------------------------------------------------------------------------- */

/** `true` runs an extractor with its defaults; an object customizes it. Both parse to the same output. */
function toggle<T extends z.ZodType<object, object>>(schema: T) {
	return z
		.union([
			z
				.literal(true)
				.transform(() => ({}))
				.pipe(schema),
			schema,
		])
		.optional();
}

/** What `PdfDocument.extract` should return. At least one extractor is required. */
export const extractRequestSchema = z
	.strictObject({
		/** Embedded images. */
		images: toggle(imageOptionsSchema),
		/** Document metadata and outline. */
		info: toggle(infoOptionsSchema),
		/** Default page selection for every extractor that does not set its own. */
		...pagesShape,
		/** Rendered pages. */
		screenshots: toggle(screenshotOptionsSchema),
		/** Detected tables. */
		tables: toggle(tableOptionsSchema),
		/** Plain text. */
		text: toggle(textOptionsSchema),
	})
	.refine(request => Boolean(request.text || request.tables || request.images || request.screenshots || request.info), {
		error: 'Request at least one of "text", "tables", "images", "screenshots" or "info".',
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

const infoFlagSchema = z
	.boolean()
	.optional()
	.catch(undefined)
	.transform(value => value ?? false);

/** The PDF `Info` dictionary as reported by pdf.js (untyped upstream). */
export const infoDictionarySchema = z.object({
	Author: infoTextSchema,
	Creator: infoTextSchema,
	IsAcroFormPresent: infoFlagSchema,
	IsLinearized: infoFlagSchema,
	IsSignaturesPresent: infoFlagSchema,
	IsXFAPresent: infoFlagSchema,
	Keywords: infoTextSchema,
	Language: infoTextSchema,
	PDFFormatVersion: infoTextSchema,
	Producer: infoTextSchema,
	Subject: infoTextSchema,
	Title: infoTextSchema,
});

/** A bookmark of the document outline. */
export interface PdfOutlineItem {
	/** Nested bookmarks. */
	readonly items: readonly PdfOutlineItem[];
	/** The bookmark label. */
	readonly title: string;
	/** External link of the bookmark, if any. */
	readonly url: string | null;
}

/** The document outline as reported by pdf.js (untyped upstream). */
export const outlineSchema: z.ZodType<readonly PdfOutlineItem[]> = z
	.array(
		z.lazy(() =>
			z.object({
				items: outlineSchema.catch([]),
				title: z.string().catch(''),
				url: z.string().nullable().catch(null),
			})
		)
	)
	.catch([]);

/** The raw XMP metadata packet, when present. */
export const xmpSchema = z.string().nullable().catch(null);
