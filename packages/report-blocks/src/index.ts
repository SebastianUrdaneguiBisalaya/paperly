/**
 * `@paperly/report-blocks`: the report content model, built on
 * `@useblocknotes/core`. A report is a `BlockNotesDocument` whose blocks are
 * `heading`, `paragraph`, `table` and `chart`, with `citation` inline elements.
 * Shared by `@paperly/report`, `@paperly/trigger` and `apps/web`, so it has no
 * PDF renderer or server dependency. Results are `{ ok, data } | { ok, error }`.
 *
 * @example
 * ```ts
 * import { applyReportOperations, reportOutline, validateReport } from '@paperly/report-blocks';
 *
 * const report = validateReport(row.content);
 * if (!report.ok) return report;
 * const next = applyReportOperations(report.data, operations);
 * const context = reportOutline(report.data);
 * ```
 *
 * @packageDocumentation
 */

export { type AiAdapter, type AiOperation, type AiStreamEvent, type Block, type BlockProps, createBlockId, type InlineNode, type JsonValue, type Operation } from '@useblocknotes/core';
export { CHART_KINDS, type ChartProps, chartBlock, chartPropsSchema, chartSeriesSchema, MAX_CHART_CATEGORIES, MAX_CHART_SERIES } from './blocks/chart';
export { type CitationProps, citationInline, citationPropsSchema } from './blocks/citation';
export { MAX_TABLE_COLUMNS, MAX_TABLE_ROWS, type TableProps, tableBlock, tableMarkdown, tablePropsSchema } from './blocks/table';
export { pickReportBlocks, reportMarkdown, reportOutline } from './context/context';
export { diffPayload, reportChanged } from './document/changes';
export { applyReportOperations, diffReports, type ReportDocument, validateReport } from './document/document';
export { MAX_OPERATIONS, operationSchema, operationsSchema, reportDocumentSchema } from './document/operations-schema';
export { ReportBlocksError, type ReportBlocksErrorCode, type ReportBlocksErrorOptions, type ReportBlocksFailure, type ReportBlocksResult, type ReportBlocksSuccess } from './errors';
export { REPORT_BLOCKS, REPORT_INLINES, reportRegistry } from './registry/registry';
