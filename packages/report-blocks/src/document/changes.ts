/**
 * Whether a report really changed: comparing documents by value, so edits
 * that undo each other (typing a word and deleting it) count as no change.
 * Shared by the editor (unsaved changes) and the server (no empty versions).
 *
 * @module
 */

import type { ReportDocument } from './document';

/**
 * The top-level keys of `current` whose values differ from `original`,
 * compared by value (JSON).
 *
 * @param original - The values before.
 * @param current - The values now.
 * @returns The changed keys with their current values; empty when nothing changed.
 *
 * @example
 * ```ts
 * diffPayload({ name: 'A', tags: ['x'] }, { name: 'A', tags: ['y'] }); // { tags: ['y'] }
 * ```
 */
export function diffPayload<T extends object>(original: Partial<T>, current: Partial<T>): Partial<T> {
	const diff: Partial<T> = {};
	// `Object.keys` types keys as `string`; they are the keys of `current`, a `Partial<T>`.
	for (const key of Object.keys(current) as (keyof T)[]) {
		if (JSON.stringify(current[key]) !== JSON.stringify(original[key])) diff[key] = current[key];
	}
	return diff;
}

/**
 * Whether two reports differ in their title or blocks.
 *
 * @param before - The saved report.
 * @param after - The report now.
 */
export function reportChanged(before: ReportDocument, after: ReportDocument): boolean {
	return Object.keys(diffPayload<ReportDocument>(before, after)).length > 0;
}
