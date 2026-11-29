/**
 * Planning a commit as a pure function: the conflict check and applying the
 * operations to the current version, before anything is written.
 *
 * @module
 */

import { applyReportOperations, type Operation, type ReportDocument, reportChanged } from '@paperly/report-blocks';
import { failure, fromReportBlocks, type ReportsResult, success } from '../errors';

/** The current version of a report, as the commit needs it. */
export interface CurrentVersion {
	readonly content: ReportDocument;
	readonly id: string;
	readonly version: number;
}

/** The version a commit will create. */
export interface PlannedVersion {
	readonly content: ReportDocument;
	readonly operations: readonly Operation[];
	readonly parentVersionId: string;
	readonly version: number;
}

/**
 * Plans the version that `operations` on top of `baseVersion` create.
 *
 * @param current - The report's current version.
 * @param baseVersion - The version number the client edited.
 * @param operations - The client's operations, in order.
 * @returns The new version, `conflict` when `baseVersion` is not the current
 * version (the client must reload), or `invalid_operations` (including
 * operations that leave the report as it was, which would be an empty version).
 *
 * @example
 * ```ts
 * planCommit({ content, id, version: 3 }, 2, operations); // conflict: version 3 is current
 * ```
 */
export function planCommit(current: CurrentVersion, baseVersion: number, operations: readonly Operation[]): ReportsResult<PlannedVersion> {
	if (baseVersion !== current.version) return failure('conflict', `The report changed: version ${current.version} is current, not ${baseVersion}. Reload it and try again.`);
	const content = applyReportOperations(current.content, operations);
	if (!content.ok) return fromReportBlocks(content.error);
	if (!reportChanged(current.content, content.data)) return failure('invalid_operations', 'The operations do not change the report.');
	return success({ content: content.data, operations, parentVersionId: current.id, version: current.version + 1 });
}
