/**
 * `@paperly/report`: text reports written by a structured-output model from
 * retrieved sources. The content is a `@paperly/report-blocks` document
 * (headings, paragraphs with `citation` inline elements, tables and charts),
 * stored as versions in `report_versions`.
 *
 * - {@link generateReport} writes the first version's content from `@paperly/rag` results.
 * - {@link renderReportPdf} renders a version with `@useblocknotes/pdf`.
 *
 * Generation and rendering run only in Trigger.dev tasks. Errors are returned as results,
 * never thrown.
 *
 * @example
 * ```ts
 * import { generateReport } from '@paperly/report';
 *
 * const report = await generateReport({ model, sources: found.data.results, title });
 * if (!report.ok) return report; // report.error.usage holds tokens spent on invalid output
 * save(report.data.content);
 * ```
 *
 * @packageDocumentation
 */

export { ReportError, type ReportErrorCode, type ReportErrorOptions, type ReportFailure, type ReportResult, type ReportSuccess } from './errors';
export { type GeneratedReport, type GenerateReportInput, generateReport, MAX_REPORT_SOURCES, type ReportSource, toBlocks } from './generation/generate-report';
export { chartPdf, REPORT_PDF_BLOCKS, REPORT_PDF_INLINES, tablePdf } from './rendering/blocks-pdf';
export { REPORT_CONTENT_TYPE, renderReportPdf } from './rendering/render-pdf';
