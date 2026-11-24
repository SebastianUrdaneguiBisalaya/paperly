/**
 * The PDF service, backed by [pdf-parse](https://github.com/mehmet-kozan/pdf-parse).
 *
 * @module
 */

import { getException, PDFParse } from 'pdf-parse';
import type { z } from 'zod';
import { failure, fromZodError, PdfError, success, toPdfError } from './errors';
import {
	extractRequestSchema,
	imageOptionsSchema,
	infoDictionarySchema,
	infoOptionsSchema,
	outlineSchema,
	type PageParameters,
	pdfSourceSchema,
	screenshotOptionsSchema,
	tableOptionsSchema,
	textOptionsSchema,
	xmpSchema,
} from './schemas';
import type { Extraction, ExtractorName, ExtractorOutputs, ExtractRequest, ImageOptions, InfoOptions, PdfInfo, PdfResult, PdfSource, ScreenshotOptions, TableOptions, TextOptions } from './types';

type Task<T> = (parser: PDFParse) => Promise<T>;

/**
 * A PDF opened for extraction. The file is parsed once, lazily, and shared by
 * every call; operations run one after another, so the instance is safe to use
 * concurrently. Every failure is returned as a {@link PdfResult}; no method throws.
 *
 * Call {@link PdfDocument.close} when done, or use {@link PdfDocument.extract}
 * for one-off extractions, which closes the document for you.
 *
 * @example
 * ```ts
 * const opened = PdfDocument.open(await Bun.file('report.pdf').bytes());
 * if (!opened.ok) throw opened.error;
 *
 * const pdf = opened.data;
 * try {
 * 	const text = await pdf.text({ pages: { first: 2 } });
 * 	const tables = await pdf.tables();
 * } finally {
 * 	await pdf.close();
 * }
 * ```
 */
export class PdfDocument {
	readonly #parser: PDFParse;
	#closed = false;
	#queue: Promise<void> = Promise.resolve();

	private constructor(parser: PDFParse) {
		this.#parser = parser;
	}

	/**
	 * Validates the source and prepares the document. Nothing is parsed until
	 * the first extraction.
	 *
	 * @param source - Raw bytes, `{ data, password }` or `{ url, password, httpHeaders }`.
	 *   Bytes are read in place, so do not modify them while the document is open.
	 * @returns The document, or a `validation_error`.
	 */
	static open(source: PdfSource): PdfResult<PdfDocument> {
		const parsed = pdfSourceSchema.safeParse(source);
		if (!parsed.success) return failure(fromZodError('Invalid PDF source.', parsed.error));
		return success(new PdfDocument(new PDFParse(parsed.data)));
	}

	/**
	 * Opens a PDF, runs the requested extractors and closes it.
	 *
	 * @param source - The PDF to read.
	 * @param request - The extractors to run; see {@link PdfDocument.extract}.
	 * @returns Exactly the requested outputs, or a {@link PdfError}.
	 *
	 * @example
	 * ```ts
	 * const result = await PdfDocument.extract(bytes, { text: true, tables: true, images: { imageThreshold: 120 } });
	 * if (result.ok) console.log(result.data.text.text, result.data.tables.mergedTables, result.data.images.pages);
	 * ```
	 */
	static async extract<const R extends ExtractRequest>(source: PdfSource, request: R): Promise<PdfResult<Extraction<R>>> {
		const opened = PdfDocument.open(source);
		if (!opened.ok) return opened;

		try {
			return await opened.data.extract(request);
		} finally {
			await opened.data.close();
		}
	}

	/**
	 * Runs several extractors in a single pass over the loaded document. Only
	 * the requested extractors run, and only their outputs are returned.
	 *
	 * @param request - `true` uses an extractor's defaults; an object customizes it.
	 *   A top-level `pages` applies to every extractor that does not set its own.
	 *
	 * @example
	 * ```ts
	 * const result = await pdf.extract({ pages: { first: 5 }, text: { parseHyperlinks: true }, info: true });
	 * if (result.ok) result.data.info.title; // `images` is not in the type: it was not requested.
	 * ```
	 */
	async extract<const R extends ExtractRequest>(request: R): Promise<PdfResult<Extraction<R>>> {
		const parsed = extractRequestSchema.safeParse(request);
		if (!parsed.success) return failure(fromZodError('Invalid extract request.', parsed.error));

		const { images, info, pages, screenshots, tables, text } = parsed.data;
		return await this.#run(async parser => {
			const output: { -readonly [K in ExtractorName]?: ExtractorOutputs[K] } = {};
			if (text) output.text = await parser.getText(toParseParameters(text, pages));
			if (tables) output.tables = await parser.getTable(toParseParameters(tables, pages));
			if (images) output.images = await parser.getImage(toParseParameters(images, pages));
			if (screenshots) output.screenshots = await parser.getScreenshot(toParseParameters(screenshots, pages));
			if (info) output.info = await readInfo(parser, toParseParameters(info, pages));
			return output as Extraction<R>;
		});
	}

	/**
	 * Extracts the text of each page and of the whole document.
	 *
	 * @returns `pages` (`{ num, text }`), the joined `text` and the `total` page count.
	 */
	text(options: TextOptions = {}): Promise<PdfResult<ExtractorOutputs['text']>> {
		return this.#extract(textOptionsSchema, options, (parser, params) => parser.getText(params));
	}

	/**
	 * Detects tables drawn with ruling lines and fills their cells with text.
	 *
	 * @returns Tables per page (`pages`) and tables merged across page breaks (`mergedTables`).
	 */
	tables(options: TableOptions = {}): Promise<PdfResult<ExtractorOutputs['tables']>> {
		return this.#extract(tableOptionsSchema, options, (parser, params) => parser.getTable(params));
	}

	/**
	 * Extracts embedded raster images as PNG. By default only the bytes are
	 * returned; set `imageDataUrl: true` to also get a data URL.
	 */
	images(options: ImageOptions = {}): Promise<PdfResult<ExtractorOutputs['images']>> {
		return this.#extract(imageOptionsSchema, options, (parser, params) => parser.getImage(params));
	}

	/**
	 * Renders pages as PNG. Use it for charts, diagrams and any vector content
	 * that is not stored as an embedded image.
	 */
	screenshots(options: ScreenshotOptions = {}): Promise<PdfResult<ExtractorOutputs['screenshots']>> {
		return this.#extract(screenshotOptionsSchema, options, (parser, params) => parser.getScreenshot(params));
	}

	/** Reads metadata, outline, permissions and, optionally, per-page links. */
	info(options: InfoOptions = {}): Promise<PdfResult<PdfInfo>> {
		return this.#extract(infoOptionsSchema, options, readInfo);
	}

	/**
	 * Releases the parsed document. Operations started before `close` finish
	 * first; later ones fail with `document_closed`. Calling it twice is a no-op.
	 */
	close(): Promise<PdfResult<void>> {
		return this.#enqueue(async () => {
			if (this.#closed) return success(undefined);
			this.#closed = true;
			try {
				await this.#parser.destroy();
				return success(undefined);
			} catch (cause) {
				return failure(toPdfError(getException(cause)));
			}
		});
	}

	/** Validates the options, converts them to `pdf-parse` parameters and runs the task. */
	async #extract<S extends z.ZodType<{ readonly pages?: PageParameters }>, T>(
		schema: S,
		options: z.input<S>,
		task: (parser: PDFParse, params: Omit<z.output<S>, 'pages'> & PageParameters) => Promise<T>
	): Promise<PdfResult<T>> {
		const parsed = schema.safeParse(options);
		if (!parsed.success) return failure(fromZodError('Invalid options.', parsed.error));
		const params = toParseParameters(parsed.data);
		return await this.#run(parser => task(parser, params));
	}

	/** Queues a task on the open document and converts its errors into results. */
	#run<T>(task: Task<T>): Promise<PdfResult<T>> {
		return this.#enqueue(async () => {
			if (this.#closed) return failure(new PdfError('document_closed', 'The PDF document is closed.'));
			try {
				return success(await task(this.#parser));
			} catch (cause) {
				return failure(toPdfError(getException(cause)));
			}
		});
	}

	/**
	 * Serializes operations. `pdf-parse` loads the document lazily without
	 * guarding concurrent loads, so parallel calls would parse the file twice.
	 */
	#enqueue<T>(operation: () => Promise<PdfResult<T>>): Promise<PdfResult<T>> {
		const result = this.#queue.then(operation);
		this.#queue = result.then(() => undefined);
		return result;
	}
}

/** Moves the parsed page selection into `pdf-parse`'s `partial` / `first` / `last` parameters. */
function toParseParameters<T extends { readonly pages?: PageParameters }>({ pages, ...options }: T, fallback?: PageParameters): Omit<T, 'pages'> & PageParameters {
	return { ...options, ...(pages ?? fallback) };
}

/** Calls `getInfo` and turns its untyped fields into a typed {@link PdfInfo}. */
async function readInfo(parser: PDFParse, params: Parameters<PDFParse['getInfo']>[0]): Promise<PdfInfo> {
	const result = await parser.getInfo(params);
	const parsedInfo = infoDictionarySchema.safeParse(result.info ?? {});
	const info = parsedInfo.success ? parsedInfo.data : infoDictionarySchema.parse({});

	return {
		author: info.Author,
		creator: info.Creator,
		dates: result.getDateNode(),
		fingerprints: (result.fingerprints ?? []).filter(fingerprint => fingerprint !== null),
		hasAcroForm: info.IsAcroFormPresent,
		hasSignatures: info.IsSignaturesPresent,
		hasXfa: info.IsXFAPresent,
		isLinearized: info.IsLinearized,
		keywords: info.Keywords,
		language: info.Language,
		outline: outlineSchema.parse(result.outline),
		pageCount: result.total,
		pages: result.pages,
		pdfVersion: info.PDFFormatVersion,
		permissions: result.permission ?? null,
		producer: info.Producer,
		subject: info.Subject,
		title: info.Title,
		xmp: xmpSchema.parse(result.metadata?.getRaw()),
	};
}
