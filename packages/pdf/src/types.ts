/**
 * Public types of the `@paperly/pdf` package. Inputs are inferred from the Zod
 * schemas and outputs reuse `pdf-parse`'s own result types, so nothing drifts.
 *
 * @module
 */

import type { DateNode, ImageResult, PageLinkResult, ScreenshotResult, TableResult, TextResult } from 'pdf-parse';
import type { z } from 'zod';
import type { PdfError } from './errors';
import type {
	extractRequestSchema,
	imageOptionsSchema,
	infoOptionsSchema,
	PdfOutlineItem,
	pageSelectionSchema,
	pdfSourceSchema,
	screenshotOptionsSchema,
	tableOptionsSchema,
	textOptionsSchema,
} from './schemas';

export type {
	DateNode,
	EmbeddedImage,
	ImageResult,
	PageImages,
	PageLinkResult,
	PageTableResult,
	PageTextResult,
	Screenshot,
	ScreenshotResult,
	TableArray,
	TableResult,
	TextResult,
} from 'pdf-parse';
export type { PdfOutlineItem } from './schemas';

/* -------------------------------------------------------------------------- */
/*                                   Inputs                                   */
/* -------------------------------------------------------------------------- */

/**
 * Where the PDF comes from.
 *
 * @example
 * ```ts
 * const fromBytes: PdfSource = await Bun.file('report.pdf').bytes();
 * const encrypted: PdfSource = { data: bytes, password: 'secret' };
 * const remote: PdfSource = { url: 'https://example.com/report.pdf', httpHeaders: { Authorization: 'Bearer …' } };
 * ```
 */
export type PdfSource = z.input<typeof pdfSourceSchema>;

/** Which pages to process: `[1, 3]`, `{ from: 2, to: 5 }`, `{ first: 3 }` or `{ last: 3 }`. */
export type PageSelection = z.input<typeof pageSelectionSchema>;

/** Options for `PdfDocument.text`. */
export type TextOptions = z.input<typeof textOptionsSchema>;

/** Options for `PdfDocument.tables`. */
export type TableOptions = z.input<typeof tableOptionsSchema>;

/** Options for `PdfDocument.images`. */
export type ImageOptions = z.input<typeof imageOptionsSchema>;

/** Options for `PdfDocument.screenshots`. */
export type ScreenshotOptions = z.input<typeof screenshotOptionsSchema>;

/** Options for `PdfDocument.info`. */
export type InfoOptions = z.input<typeof infoOptionsSchema>;

/** What `PdfDocument.extract` should return. */
export type ExtractRequest = z.input<typeof extractRequestSchema>;

/* -------------------------------------------------------------------------- */
/*                                   Outputs                                  */
/* -------------------------------------------------------------------------- */

/** Document-level information. Fields missing from the PDF are `null`. */
export interface PdfInfo {
	readonly author: string | null;
	readonly creator: string | null;
	/** Creation and modification dates from the Info dictionary and XMP metadata. */
	readonly dates: DateNode;
	/** Stable identifiers of the file, useful for caching and de-duplication. */
	readonly fingerprints: readonly string[];
	readonly hasAcroForm: boolean;
	readonly hasSignatures: boolean;
	readonly hasXfa: boolean;
	readonly isLinearized: boolean;
	readonly keywords: string | null;
	readonly language: string | null;
	/** The bookmarks tree. Empty when the PDF has none. */
	readonly outline: readonly PdfOutlineItem[];
	/** Total number of pages. */
	readonly pageCount: number;
	/** Per-page links, labels and sizes. Only filled when `parsePageInfo` is `true`. */
	readonly pages: readonly PageLinkResult[];
	/** The PDF version, e.g. `'1.7'`. */
	readonly pdfVersion: string | null;
	/** Permission flags, or `null` when the PDF is unrestricted. */
	readonly permissions: readonly number[] | null;
	readonly producer: string | null;
	readonly subject: string | null;
	readonly title: string | null;
	/** The raw XMP metadata packet, when present. */
	readonly xmp: string | null;
}

/** The output of each extractor. */
export interface ExtractorOutputs {
	readonly images: ImageResult;
	readonly info: PdfInfo;
	readonly screenshots: ScreenshotResult;
	readonly tables: TableResult;
	readonly text: TextResult;
}

/** The name of an extractor. */
export type ExtractorName = keyof ExtractorOutputs;

/**
 * The output of `PdfDocument.extract`: exactly the extractors that were
 * requested. Extractors passed as a possibly-`undefined` value are optional.
 */
export type Extraction<R extends ExtractRequest> = {
	readonly [K in Extract<keyof R, ExtractorName>]: undefined extends R[K] ? ExtractorOutputs[K] | undefined : ExtractorOutputs[K];
};

/* -------------------------------------------------------------------------- */
/*                                   Results                                  */
/* -------------------------------------------------------------------------- */

/** A successful operation carrying its data. */
export interface PdfSuccess<T> {
	readonly data: T;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link PdfError}. */
export interface PdfFailure {
	readonly error: PdfError;
	readonly ok: false;
}

/** The outcome of every PDF operation. Errors are returned, never thrown. */
export type PdfResult<T> = PdfSuccess<T> | PdfFailure;
