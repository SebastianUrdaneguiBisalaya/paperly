/**
 * The PDF implementation of the `@paperly/blocks` extraction contract.
 *
 * @module
 */

import {
	type DocumentExtractor,
	type ExtractedUnit,
	ExtractionError,
	type ExtractionErrorCode,
	type ExtractionResult,
	type ExtractionSource,
	type ExtractionSummary,
	extractedUnitSchema,
	extractionFailure,
	extractionSourceSchema,
	extractionSuccess,
	type UnitCallback,
} from '@paperly/blocks';
import { PdfDocument } from '../document/document';
import type { PdfError, PdfErrorCode } from '../errors';
import { renderPage } from '../render/render-page';
import { bodyFontSize, countFontSizes, type FontSizeHistogram } from '../to-blocks/font-size';
import { toBlocks } from '../to-blocks/to-blocks';

/** Width, in pixels, of the render sent to the vision model for scanned pages (about 190 DPI on A4/Letter). */
export const VISION_RENDER_WIDTH = 1600;

const ERROR_CODES: Readonly<Record<PdfErrorCode, ExtractionErrorCode>> = {
	aborted: 'aborted',
	callback_error: 'callback_error',
	document_closed: 'unknown_error',
	incorrect_password: 'incorrect_password',
	invalid_pdf: 'invalid_document',
	malformed_pdf: 'malformed_document',
	network_error: 'network_error',
	password_required: 'password_required',
	unknown_error: 'unknown_error',
	validation_error: 'validation_error',
};

/**
 * Extracts a PDF page by page. Digital pages become blocks (see `toBlocks`)
 * plus their figure assets; scanned pages are delivered with `needsVision`
 * (a PNG render) and no blocks. One unit per page, in page order.
 *
 * @example
 * ```ts
 * const result = await pdfExtractor.extract({ data: bytes }, async unit => save(documentId, unit));
 * if (result.ok) console.log(result.data.unitCount);
 * ```
 */
export const pdfExtractor: DocumentExtractor = {
	contentTypes: ['application/pdf'],
	extract,
};

async function extract(source: ExtractionSource, onUnit: UnitCallback): Promise<ExtractionResult<ExtractionSummary>> {
	const parsed = extractionSourceSchema.safeParse(source);
	if (!parsed.success)
		return extractionFailure(new ExtractionError('validation_error', 'Invalid extraction source.', { cause: parsed.error, issues: parsed.error.issues.map(issue => issue.message) }));

	const opened = await PdfDocument.open(parsed.data);
	if (!opened.ok) return extractionFailure(toExtractionError(opened.error));
	const pdf = opened.data;

	try {
		const analysis = await pdf.analyzePages();
		if (!analysis.ok) return extractionFailure(toExtractionError(analysis.error));
		const scanned = new Set(analysis.data.filter(page => page.kind === 'scanned').map(page => page.pageNumber));
		const digital = analysis.data.filter(page => page.kind === 'digital').map(page => page.pageNumber);

		const histogram: FontSizeHistogram = new Map();
		if (digital.length > 0) {
			const counted = await pdf.eachPage(({ page }) => countFontSizes(page, histogram), { pages: digital });
			if (!counted.ok) return extractionFailure(toExtractionError(counted.error));
		}
		const bodySize = bodyFontSize(histogram);

		// Errors thrown by `onUnit` are told apart from conversion errors, which also surface as `callback_error`.
		let callbackFailure: Error | null = null;
		const result = await pdf.eachPage(async ({ page, pageNumber }) => {
			const unit: ExtractedUnit = scanned.has(pageNumber)
				? { assets: [], blocks: [], needsVision: (await renderPage(page, { desiredWidth: VISION_RENDER_WIDTH, scale: 1 })).png, unit: pageNumber }
				: { ...(await toBlocks(page, { bodyFontSize: bodySize })), needsVision: null, unit: pageNumber };
			const valid = extractedUnitSchema.parse(unit);
			try {
				await onUnit(valid);
			} catch (thrown) {
				callbackFailure = thrown instanceof Error ? thrown : new Error(String(thrown));
				throw callbackFailure;
			}
		});
		if (!result.ok) {
			const fromCallback = callbackFailure !== null && result.error.cause === callbackFailure;
			return extractionFailure(
				fromCallback
					? new ExtractionError('callback_error', 'The onUnit callback threw an error.', { cause: result.error.cause instanceof Error ? result.error.cause : undefined })
					: toExtractionError(result.error)
			);
		}
		return extractionSuccess({ unitCount: pdf.pageCount });
	} finally {
		await pdf.close();
	}
}

/** Maps a {@link PdfError} to the shared error codes. A failed conversion step is reported as `unknown_error`. */
function toExtractionError(error: PdfError): ExtractionError {
	const code = error.code === 'callback_error' ? 'unknown_error' : ERROR_CODES[error.code];
	const cause = error.code === 'callback_error' && error.cause instanceof Error ? error.cause : error;
	return new ExtractionError(code, cause.message || error.message, { cause, issues: error.issues });
}
