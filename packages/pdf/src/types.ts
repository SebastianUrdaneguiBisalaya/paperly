/**
 * Public types of the `@paperly/pdf` package. Inputs are inferred from the Zod
 * schemas, so the types and the runtime validation never drift apart.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { z } from 'zod';
import type { PdfError } from './errors';
import type { analyzeOptionsSchema, imageOptionsSchema, openOptionsSchema, pageOptionsSchema, pageSelectionSchema, pdfSourceSchema, renderOptionsSchema } from './schemas';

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
 * const remote: PdfSource = { url: presignedUrl };
 * ```
 */
export type PdfSource = z.input<typeof pdfSourceSchema>;

/** Options applied when the document is loaded. */
export type OpenOptions = z.input<typeof openOptionsSchema>;

/** Which pages to process: `[1, 3]`, `{ from: 2, to: 5 }`, `{ first: 3 }` or `{ last: 3 }`. */
export type PageSelection = z.input<typeof pageSelectionSchema>;

/** Options for `PdfDocument.eachPage`. */
export type PageOptions = z.input<typeof pageOptionsSchema>;

/** Options for `PdfDocument.eachImage`. */
export type ImageOptions = z.input<typeof imageOptionsSchema>;

/** Options for `PdfDocument.eachRender`. */
export type RenderOptions = z.input<typeof renderOptionsSchema>;

/** Options for `PdfDocument.analyzePages`. */
export type AnalyzeOptions = z.input<typeof analyzeOptionsSchema>;

/** A callback awaited once per item before the next one is produced. */
export type Visitor<T> = (item: T) => void | Promise<void>;

/* -------------------------------------------------------------------------- */
/*                                   Outputs                                  */
/* -------------------------------------------------------------------------- */

/** Document-level information. Fields missing from the PDF are `null`. */
export interface PdfInfo {
	readonly author: string | null;
	readonly creationDate: Date | null;
	readonly creator: string | null;
	/** A stable identifier of the file, useful for caching and de-duplication. */
	readonly fingerprint: string;
	readonly keywords: string | null;
	readonly language: string | null;
	readonly modificationDate: Date | null;
	/** Total number of pages. */
	readonly pageCount: number;
	/** The PDF version, e.g. `'1.7'`. */
	readonly pdfVersion: string | null;
	readonly producer: string | null;
	readonly subject: string | null;
	readonly title: string | null;
}

/**
 * A loaded page. `page` is only valid during the callback: its resources are
 * released as soon as the callback settles.
 */
export interface PdfPage {
	/** Height in points. */
	readonly height: number;
	/** The pdf.js page, for text content and operator lists. */
	readonly page: PDFPageProxy;
	/** 1-based page number. */
	readonly pageNumber: number;
	/** Width in points. */
	readonly width: number;
}

/** A PNG image: an embedded image or a page render. */
export interface PdfPng {
	/** Height in pixels. */
	readonly height: number;
	/** 1-based page number. */
	readonly pageNumber: number;
	/** The PNG bytes. */
	readonly png: Uint8Array;
	/** Width in pixels. */
	readonly width: number;
}

/** An embedded raster image, converted to PNG. */
export interface PdfImage extends PdfPng {
	/** 0-based position of the image on its page. */
	readonly index: number;
}

/** A table drawn with ruling lines. */
export interface PdfTable {
	/** Bounding box in PDF points, origin at the bottom-left: `[x1, y1, x2, y2]`. */
	readonly bbox: readonly [number, number, number, number];
	/** 0-based position of the table on its page, top to bottom. */
	readonly index: number;
	/** 1-based page number. */
	readonly pageNumber: number;
	/** Cell texts, top row first. A spanning cell keeps its text in the cell where it starts; the others are empty. */
	readonly rows: readonly (readonly string[])[];
}

/** Why a page was classified as it was. */
export type PageReason = 'text' | 'no_text' | 'full_page_image' | 'unreadable_text';

/** The classification of one page. */
export interface PageAnalysis {
	/** Largest fraction of the page area covered by a single image, from `0` to `1`. */
	readonly imageCoverage: number;
	/** Fraction of non-whitespace characters that are invalid (replacement, private-use or control). */
	readonly invalidCharRatio: number;
	/** `digital`: extract text with pdf.js. `scanned`: read the page with a vision model. */
	readonly kind: 'digital' | 'scanned';
	/** 1-based page number. */
	readonly pageNumber: number;
	readonly reason: PageReason;
	/** Number of non-whitespace characters in the text layer. */
	readonly textLength: number;
}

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
