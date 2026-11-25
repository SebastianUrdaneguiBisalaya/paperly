/**
 * Validating and changing report documents with the report registry.
 *
 * @module
 */

import { applyOperations, type BlockNotesDocument, diffDocuments, type JsonValue, type Operation, validateDocument } from '@useblocknotes/core';
import { describeIssue, failure, fromOperationError, type ReportBlocksResult, success } from '../errors';
import { reportRegistry } from '../registry/registry';

/** A report: a title and its blocks, plain serializable JSON. */
export type ReportDocument = BlockNotesDocument;

/**
 * Validates a report document: its shape, unique block ids, known block and
 * inline types, and every block's props.
 *
 * @param input - Parsed JSON (e.g. from the database or a model) or a document.
 * @returns The document with parsed props, or `invalid_document` with its issues.
 *
 * @example
 * ```ts
 * const report = validateReport(row.content);
 * if (!report.ok) console.error(report.error.issues);
 * ```
 */
export function validateReport(input: JsonValue | ReportDocument): ReportBlocksResult<ReportDocument> {
	const result = validateDocument(input, reportRegistry);
	if (result.ok) return success(result.value);
	return failure('invalid_document', 'The report document is invalid.', { issues: result.error.map(describeIssue) });
}

/**
 * Applies operations to a report. Pure and all-or-nothing: the input is never
 * mutated, and the first invalid operation rejects the whole batch.
 *
 * @param document - The current report.
 * @param operations - The operations, in order.
 * @returns The new report, or an error naming the rejected operation.
 *
 * @example
 * ```ts
 * const next = applyReportOperations(current, [{ op: 'set_title', title: 'Q3 review' }]);
 * if (!next.ok) console.error(next.error.code, next.error.operationIndex);
 * ```
 */
export function applyReportOperations(document: ReportDocument, operations: readonly Operation[]): ReportBlocksResult<ReportDocument> {
	const result = applyOperations(document, operations, { registry: reportRegistry });
	return result.ok ? success(result.value) : fromOperationError(result.error);
}

/**
 * The operations that turn one report into another: applying them to `before`
 * yields `after`.
 *
 * @param before - The previous report.
 * @param after - The new report.
 */
export function diffReports(before: ReportDocument, after: ReportDocument): readonly Operation[] {
	return diffDocuments(before, after);
}
