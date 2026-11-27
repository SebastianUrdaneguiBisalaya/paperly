import { describe, expect, test } from 'bun:test';
import type { Block, ReportDocument } from '@paperly/report-blocks';
import { revisionDiff } from './revision-diff';

function paragraph(id: string, text: string): Block {
	return { content: [{ text, type: 'text' }], id, props: {}, type: 'paragraph' };
}

const base: ReportDocument = { blocks: [paragraph('a', 'One'), paragraph('b', 'Two'), paragraph('c', 'Three')], title: 'Report' };

describe('revisionDiff', () => {
	test('marks added, removed, changed and unchanged blocks in order', () => {
		const diff = revisionDiff(base, [
			{ id: 'b', op: 'delete' },
			{ content: [{ text: 'Three!', type: 'text' }], id: 'c', op: 'update' },
			{ afterId: 'c', block: paragraph('d', 'Four'), op: 'insert' },
		]);
		expect(diff?.title).toBeNull();
		expect(diff?.rows.map(row => [row.kind, row.block.id])).toEqual([
			['same', 'a'],
			['removed', 'b'],
			['changed', 'c'],
			['added', 'd'],
		]);
		const changed = diff?.rows[2];
		expect(changed?.kind === 'changed' ? changed.before.content : null).toEqual([{ text: 'Three', type: 'text' }]);
	});

	test('keeps a removed last block at the end and reports a new title', () => {
		const diff = revisionDiff(base, [
			{ id: 'c', op: 'delete' },
			{ op: 'set_title', title: 'Renamed' },
		]);
		expect(diff?.title).toBe('Renamed');
		expect(diff?.rows.map(row => row.kind)).toEqual(['same', 'same', 'removed']);
	});

	test('returns null when the operations do not apply to the version', () => {
		expect(revisionDiff(base, [{ id: 'missing', op: 'delete' }])).toBeNull();
	});
});
