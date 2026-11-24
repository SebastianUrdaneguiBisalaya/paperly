/**
 * The PDF service, backed by [pdf.js](https://github.com/mozilla/pdf.js).
 *
 * @module
 */

import { getDocument, PDFDateString, type PDFDocumentLoadingTask, type PDFDocumentProxy, type PDFPageProxy, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { z } from 'zod';
import { analyzePage } from '../analysis/analyze-page';
import { failure, fromZodError, PdfError, success, toPdfError } from '../errors';
import { pageImages } from '../images/page-images';
import { toPng } from '../images/to-png';
import { renderPage } from '../render/render-page';
import { analyzeOptionsSchema, imageOptionsSchema, infoDictionarySchema, openOptionsSchema, pageOptionsSchema, type pageSelectionSchema, pdfSourceSchema, renderOptionsSchema } from '../schemas';
import { detectTables } from '../tables/detect-tables';
import type { AnalyzeOptions, ImageOptions, OpenOptions, PageAnalysis, PageOptions, PdfImage, PdfInfo, PdfPage, PdfPng, PdfResult, PdfSource, PdfTable, RenderOptions, Visitor } from '../types';
import { pageNumbers } from './page-numbers';

/** Folder of the installed `pdfjs-dist`, for its fonts, CMaps, color profiles and WASM decoders. */
const PDFJS_ROOT = new URL('.', import.meta.resolve('pdfjs-dist/package.json'));
const assetPath = (folder: string) => new URL(`${folder}/`, PDFJS_ROOT).pathname;

/** Load parameters applied to every document. */
const LOAD_DEFAULTS = {
	cMapPacked: true,
	cMapUrl: assetPath('cmaps'),
	// Exposes font names (e.g. `Helvetica-Bold`) to detect bold and italic text.
	// Glyph outlines of rendered pages stay cached per font, bounded by the distinct glyphs used.
	fontExtraProperties: true,
	iccUrl: assetPath('iccs'),
	// Never evaluate code embedded in the PDF.
	isEvalSupported: false,
	// Decode images in JavaScript so their pixels can be read and re-encoded.
	isImageDecoderSupported: false,
	isOffscreenCanvasSupported: false,
	standardFontDataUrl: assetPath('standard_fonts'),
	useSystemFonts: false,
	verbosity: VerbosityLevel.ERRORS,
	wasmUrl: assetPath('wasm'),
};

/**
 * An open PDF. The file is loaded once; operations run one after another, so
 * the instance is safe to use concurrently. Pages are processed one at a time
 * and released before the next one: callbacks receive each item and are
 * awaited, so nothing is accumulated in memory. No method throws.
 *
 * @example
 * ```ts
 * const opened = await PdfDocument.open(bytes);
 * if (!opened.ok) return console.error(opened.error.code);
 *
 * const pdf = opened.data;
 * try {
 * 	const analysis = await pdf.analyzePages();
 * 	await pdf.eachRender(async ({ pageNumber, png }) => upload(pageNumber, png), { pages: [2], scale: 2 });
 * } finally {
 * 	await pdf.close();
 * }
 * ```
 */
export class PdfDocument {
	readonly #task: PDFDocumentLoadingTask;
	readonly #pdf: PDFDocumentProxy;
	#closed = false;
	#queue: Promise<void> = Promise.resolve();

	private constructor(task: PDFDocumentLoadingTask, pdf: PDFDocumentProxy) {
		this.#task = task;
		this.#pdf = pdf;
	}

	/**
	 * Validates the source and loads the document.
	 *
	 * @param source - Raw bytes, `{ data, password }` or `{ url, password, httpHeaders }`.
	 *   Bytes are handed to pdf.js without copying: do not reuse them while the document is open.
	 * @param options - Load options such as `maxImageSize`.
	 * @returns The open document, or a {@link PdfError} (`validation_error`, `invalid_pdf`, `password_required`…).
	 */
	static async open(source: PdfSource, options: OpenOptions = {}): Promise<PdfResult<PdfDocument>> {
		const parsedSource = pdfSourceSchema.safeParse(source);
		if (!parsedSource.success) return failure(fromZodError('Invalid PDF source.', parsedSource.error));
		const parsedOptions = openOptionsSchema.safeParse(options);
		if (!parsedOptions.success) return failure(fromZodError('Invalid open options.', parsedOptions.error));

		const task = getDocument({ ...LOAD_DEFAULTS, ...parsedOptions.data, ...parsedSource.data });
		try {
			return success(new PdfDocument(task, await task.promise));
		} catch (thrown) {
			await task.destroy();
			return failure(toPdfError(thrown instanceof Error ? thrown : new Error(String(thrown))));
		}
	}

	/** Total number of pages. */
	get pageCount(): number {
		return this.#pdf.numPages;
	}

	/** Reads the page count, the fingerprint and the metadata of the `Info` dictionary. */
	info(): Promise<PdfResult<PdfInfo>> {
		return this.#run(async pdf => {
			const { info } = await pdf.getMetadata();
			const fields = infoDictionarySchema.parse(info);
			return {
				author: fields.Author,
				creationDate: fields.CreationDate ? PDFDateString.toDateObject(fields.CreationDate) : null,
				creator: fields.Creator,
				fingerprint: pdf.fingerprints[0] ?? '',
				keywords: fields.Keywords,
				language: fields.Language,
				modificationDate: fields.ModDate ? PDFDateString.toDateObject(fields.ModDate) : null,
				pageCount: pdf.numPages,
				pdfVersion: fields.PDFFormatVersion,
				producer: fields.Producer,
				subject: fields.Subject,
				title: fields.Title,
			};
		});
	}

	/**
	 * Calls `callback` with each selected page, one at a time. The page is
	 * released once the callback settles.
	 *
	 * @example
	 * ```ts
	 * await pdf.eachPage(async ({ page }) => blocks.push(...toBlocks(await page.getTextContent())));
	 * ```
	 */
	eachPage(callback: Visitor<PdfPage>, options: PageOptions = {}): Promise<PdfResult<void>> {
		const parsed = pageOptionsSchema.safeParse(options);
		if (!parsed.success) return Promise.resolve(failure(fromZodError('Invalid options.', parsed.error)));
		return this.#run(() =>
			this.#visitPages(parsed.data.pages, page => {
				const { height, width } = page.getViewport({ scale: 1 });
				return invoke(callback, { height, page, pageNumber: page.pageNumber, width });
			})
		);
	}

	/**
	 * Calls `callback` with each embedded raster image as PNG, page by page.
	 * An image drawn several times on a page is delivered once.
	 *
	 * @example
	 * ```ts
	 * await pdf.eachImage(({ pageNumber, index, png }) => storage.put(`${pageNumber}-${index}.png`, png), { minSize: 120 });
	 * ```
	 */
	eachImage(callback: Visitor<PdfImage>, options: ImageOptions = {}): Promise<PdfResult<void>> {
		const parsed = imageOptionsSchema.safeParse(options);
		if (!parsed.success) return Promise.resolve(failure(fromZodError('Invalid options.', parsed.error)));
		const { minSize, pages } = parsed.data;
		return this.#run(() =>
			this.#visitPages(pages, async page => {
				let index = 0;
				for await (const { image } of pageImages(page)) {
					if (image.width < minSize || image.height < minSize) continue;
					const png = await toPng(image);
					if (png) await invoke(callback, { height: image.height, index: index++, pageNumber: page.pageNumber, png, width: image.width });
				}
			})
		);
	}

	/**
	 * Calls `callback` with each selected page rendered as PNG. Use it for
	 * charts, diagrams and scanned pages.
	 *
	 * @example
	 * ```ts
	 * await pdf.eachRender(({ pageNumber, png }) => describe(pageNumber, png), { desiredWidth: 1600 });
	 * ```
	 */
	eachRender(callback: Visitor<PdfPng>, options: RenderOptions = {}): Promise<PdfResult<void>> {
		const parsed = renderOptionsSchema.safeParse(options);
		if (!parsed.success) return Promise.resolve(failure(fromZodError('Invalid options.', parsed.error)));
		const { pages, ...size } = parsed.data;
		return this.#run(() =>
			this.#visitPages(pages, async page => {
				const rendered = await renderPage(page, size);
				await invoke(callback, { ...rendered, pageNumber: page.pageNumber });
			})
		);
	}

	/**
	 * Calls `callback` with each table drawn with ruling lines, page by page,
	 * with its cells filled from the text layer. Borderless tables are not
	 * detected. Meant for `digital` pages.
	 *
	 * @example
	 * ```ts
	 * await pdf.eachTable(({ pageNumber, rows }) => tables.push({ pageNumber, rows }), { pages: digitalPages });
	 * ```
	 */
	eachTable(callback: Visitor<PdfTable>, options: PageOptions = {}): Promise<PdfResult<void>> {
		const parsed = pageOptionsSchema.safeParse(options);
		if (!parsed.success) return Promise.resolve(failure(fromZodError('Invalid options.', parsed.error)));
		return this.#run(() =>
			this.#visitPages(parsed.data.pages, async page => {
				const tables = await detectTables(page);
				for (const [index, table] of tables.entries()) await invoke(callback, { ...table, index, pageNumber: page.pageNumber });
			})
		);
	}

	/**
	 * Classifies each selected page as `digital` or `scanned`: no text, an image
	 * covering almost the whole page, or mostly invalid characters mean `scanned`.
	 *
	 * @example
	 * ```ts
	 * const result = await pdf.analyzePages();
	 * if (result.ok) const scanned = result.data.filter(page => page.kind === 'scanned');
	 * ```
	 */
	analyzePages(options: AnalyzeOptions = {}): Promise<PdfResult<readonly PageAnalysis[]>> {
		const parsed = analyzeOptionsSchema.safeParse(options);
		if (!parsed.success) return Promise.resolve(failure(fromZodError('Invalid options.', parsed.error)));
		const { pages, ...thresholds } = parsed.data;
		return this.#run(async () => {
			const analysis: PageAnalysis[] = [];
			await this.#visitPages(pages, async page => {
				analysis.push(await analyzePage(page, thresholds));
			});
			return analysis;
		});
	}

	/**
	 * Releases the document. Operations started before `close` finish first;
	 * later ones fail with `document_closed`. Calling it twice is a no-op.
	 */
	close(): Promise<PdfResult<void>> {
		return this.#enqueue(async () => {
			if (this.#closed) return success(undefined);
			this.#closed = true;
			try {
				await this.#task.destroy();
				return success(undefined);
			} catch (thrown) {
				return failure(toPdfError(thrown instanceof Error ? thrown : new Error(String(thrown))));
			}
		});
	}

	/** Loads each selected page, runs `visit` and releases the page before the next one. */
	async #visitPages(selection: z.output<typeof pageSelectionSchema> | undefined, visit: (page: PDFPageProxy) => Promise<void>): Promise<void> {
		const numbers = pageNumbers(selection, this.#pdf.numPages);
		if (numbers instanceof PdfError) throw numbers;
		for (const pageNumber of numbers) {
			const page = await this.#pdf.getPage(pageNumber);
			try {
				await visit(page);
			} finally {
				page.cleanup();
			}
		}
	}

	/** Queues a task on the open document and converts anything it throws into a result. */
	#run<T>(task: (pdf: PDFDocumentProxy) => Promise<T>): Promise<PdfResult<T>> {
		return this.#enqueue(async () => {
			if (this.#closed) return failure(new PdfError('document_closed', 'The PDF document is closed.'));
			try {
				return success(await task(this.#pdf));
			} catch (thrown) {
				return failure(toPdfError(thrown instanceof Error ? thrown : new Error(String(thrown))));
			}
		});
	}

	/** Serializes operations, so pages are never processed concurrently. */
	#enqueue<T>(operation: () => Promise<PdfResult<T>>): Promise<PdfResult<T>> {
		const result = this.#queue.then(operation);
		this.#queue = result.then(() => undefined);
		return result;
	}
}

/** Awaits a user callback, reporting its failure as `callback_error`. */
async function invoke<T>(callback: Visitor<T>, item: T): Promise<void> {
	try {
		await callback(item);
	} catch (thrown) {
		throw new PdfError('callback_error', 'A callback threw an error.', { cause: thrown instanceof Error ? thrown : new Error(String(thrown)) });
	}
}
