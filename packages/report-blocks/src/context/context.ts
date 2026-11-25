/**
 * Text views of a report for AI context, bound to the report registry.
 *
 * @module
 */

import { type Block, type OutlineOptions, outline, type PickOptions, pick, toMarkdown } from '@useblocknotes/core';
import type { ReportDocument } from '../document/document';
import { reportRegistry } from '../registry/registry';

/**
 * A compact view of a report: the title, then one line per block with its id.
 *
 * @param document - The report.
 * @param options - The maximum length of each line (80 by default).
 */
export function reportOutline(document: ReportDocument, options?: OutlineOptions): string {
	return outline(document, reportRegistry, options);
}

/**
 * Markdown of a whole report or of some of its blocks.
 *
 * @param input - The report, or blocks from {@link pickReportBlocks}.
 */
export function reportMarkdown(input: ReportDocument | readonly Block[]): string {
	return toMarkdown(input, reportRegistry);
}

/**
 * Some blocks of a report, in document order, optionally with their neighbors.
 *
 * @param document - The report.
 * @param blockIds - The blocks to keep; unknown ids are ignored.
 * @param options - How many blocks to include before and after each one (0 by default).
 *
 * @example
 * ```ts
 * reportMarkdown(pickReportBlocks(report, selection.blockIds, { neighbors: 1 }));
 * ```
 */
export function pickReportBlocks(document: ReportDocument, blockIds: readonly string[], options?: PickOptions): readonly Block[] {
	return pick(document, blockIds, options);
}
