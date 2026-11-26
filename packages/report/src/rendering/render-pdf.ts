/**
 * Renders a report version to PDF with `@useblocknotes/pdf`, locally (no
 * external service). Runs only in Trigger.dev tasks.
 *
 * @module
 */

import type { ReportDocument } from '@paperly/report-blocks';
import { exportPdf } from '@useblocknotes/pdf';
import { failure, type ReportResult, success } from '../errors';
import { REPORT_PDF_BLOCKS, REPORT_PDF_INLINES } from './blocks-pdf';

/** MIME type of the rendered file. */
export const REPORT_CONTENT_TYPE = 'application/pdf';

/**
 * Renders a report to PDF bytes.
 *
 * @param document - A report valid against the `@paperly/report-blocks` registry, e.g. a stored version.
 * @returns The PDF bytes, or `render_error` (with the validation issues when the document is invalid).
 *
 * @example
 * ```ts
 * const pdf = await renderReportPdf(version.content);
 * if (!pdf.ok) throw pdf.error;
 * await storage.put({ body: pdf.data, contentType: REPORT_CONTENT_TYPE, key });
 * ```
 */
export async function renderReportPdf(document: ReportDocument): Promise<ReportResult<Uint8Array>> {
	try {
		const result = await exportPdf(document, { blocks: REPORT_PDF_BLOCKS, inlines: REPORT_PDF_INLINES });
		if (!result.ok) {
			if (result.error.code === 'invalid_document') return failure('render_error', 'The report is not a valid document.', { issues: result.error.issues.map(issue => issue.code) });
			return failure('render_error', result.error.message);
		}
		return success(new Uint8Array(await result.value.arrayBuffer()));
	} catch (thrown) {
		return failure('render_error', 'Could not render the report PDF.', { cause: thrown instanceof Error ? thrown : new Error(String(thrown)) });
	}
}
