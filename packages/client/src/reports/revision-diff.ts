/**
 * The diff of an AI revision, block by block, to preview it before it is
 * accepted or rejected.
 *
 * @module
 */

import { applyReportOperations, type Block, type Operation, type ReportDocument } from '@paperly/report-blocks';

/** One block of a revision's diff. */
export type RevisionDiffRow =
	| { readonly block: Block; readonly kind: 'same' | 'added' | 'removed' }
	/** `before` is the block as it was; `block` as the revision leaves it. */
	| { readonly before: Block; readonly block: Block; readonly kind: 'changed' };

/** A revision's diff: its blocks in the revised order, removed ones where they were. */
export interface RevisionDiff {
	readonly rows: readonly RevisionDiffRow[];
	/** The new title, or `null` when it does not change. */
	readonly title: string | null;
}

/**
 * Compares a version with the result of applying a revision's operations,
 * matching blocks by id. A removed block shows before the first kept block
 * that followed it.
 *
 * @param base - The version the revision was made on.
 * @param operations - The revision's operations.
 * @returns The diff, or `null` when the operations cannot be applied to `base`.
 */
export function revisionDiff(base: ReportDocument, operations: readonly Operation[]): RevisionDiff | null {
	const applied = applyReportOperations(base, operations);
	if (!applied.ok) return null;
	const after = applied.data;
	const baseIndex = new Map(base.blocks.map((block, index) => [block.id, index]));
	const kept = new Set(after.blocks.map(block => block.id));
	const removed = base.blocks.filter(block => !kept.has(block.id));
	const rows: RevisionDiffRow[] = [];
	let next = 0;

	const flushRemoved = (until: number) => {
		while (next < removed.length) {
			const block = removed[next];
			if (!block || (baseIndex.get(block.id) ?? 0) > until) return;
			rows.push({ block, kind: 'removed' });
			next += 1;
		}
	};

	for (const block of after.blocks) {
		const index = baseIndex.get(block.id);
		const before = index === undefined ? undefined : base.blocks[index];
		if (index === undefined || !before) {
			rows.push({ block, kind: 'added' });
			continue;
		}
		flushRemoved(index);
		rows.push(JSON.stringify(before) === JSON.stringify(block) ? { block, kind: 'same' } : { before, block, kind: 'changed' });
	}
	flushRemoved(Number.POSITIVE_INFINITY);
	return { rows, title: after.title === base.title ? null : after.title };
}
