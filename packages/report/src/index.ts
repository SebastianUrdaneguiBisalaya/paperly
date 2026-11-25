/**
 * `@paperly/report`: text reports written by a structured-output model from
 * retrieved sources, stored as structured content and exported to PDF.
 *
 * - {@link reportContentSchema} is the stored shape (`reports.content`):
 *   sections of blocks with citations, extensible to new block kinds.
 * - {@link generateReport} writes the content from `@paperly/rag` results.
 * - {@link renderReportPdf} renders it with `@react-pdf/renderer`.
 *
 * Generation and rendering run only in Trigger.dev tasks. Errors are
 * returned as results, never thrown.
 *
 * @example
 * ```ts
 * import { generateReport, renderReportPdf } from '@paperly/report';
 *
 * const report = await generateReport({ model, sources: found.data.results, title });
 * if (!report.ok) return report; // report.error.usage holds tokens spent on invalid output
 * const pdf = await renderReportPdf(report.data.content);
 * ```
 *
 * @packageDocumentation
 */

export {
	REPORT_CONTENT_VERSION,
	type ReportBlock,
	type ReportCitation,
	type ReportContent,
	type ReportParagraph,
	type ReportSection,
	reportBlockSchema,
	reportCitationSchema,
	reportContentSchema,
	reportParagraphSchema,
	reportSectionSchema,
} from './content/schemas';
export { citationKey, listSources } from './content/sources';
export { ReportError, type ReportErrorCode, type ReportErrorOptions, type ReportFailure, type ReportResult, type ReportSuccess } from './errors';
export { type GeneratedReport, type GenerateReportInput, generateReport, MAX_REPORT_SOURCES, type ReportSource } from './generation/generate-report';
export { REPORT_CONTENT_TYPE, renderReportPdf } from './rendering/render-pdf';
