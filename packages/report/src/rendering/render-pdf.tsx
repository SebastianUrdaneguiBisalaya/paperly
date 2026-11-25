/**
 * PDF rendering of a report. Runs only in Trigger.dev tasks: the bytes are
 * held in memory and must never pass through Next.js.
 *
 * @module
 */

import { renderToBuffer } from '@react-pdf/renderer';
import type { ReportContent } from '../content/schemas';
import { failure, type ReportResult, success } from '../errors';
import { ReportDocument } from './report-document';

/** The MIME type of a rendered report. */
export const REPORT_CONTENT_TYPE = 'application/pdf';

/**
 * Renders a report to PDF bytes, ready for `Storage.put`.
 *
 * @returns The PDF bytes, or `render_error`.
 *
 * @example
 * ```ts
 * const pdf = await renderReportPdf(content);
 * if (!pdf.ok) return pdf;
 * await storage.put({ body: pdf.data, contentType: REPORT_CONTENT_TYPE, key });
 * ```
 */
export async function renderReportPdf(content: ReportContent): Promise<ReportResult<Uint8Array>> {
	try {
		return success(await renderToBuffer(<ReportDocument content={content} />));
	} catch (caught) {
		const cause = caught instanceof Error ? caught : new Error(String(caught));
		return failure('render_error', 'Could not render the report PDF.', { cause });
	}
}
