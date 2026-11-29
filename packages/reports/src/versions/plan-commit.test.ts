import { describe, expect, test } from 'bun:test';
import type { ReportDocument } from '@paperly/report-blocks';
import { planCommit } from './plan-commit';

const content: ReportDocument = {
	blocks: [{ content: [{ text: 'Hello', type: 'text' }], id: 'p1', props: {}, type: 'paragraph' }],
	title: 'Notes',
};
const current = { content, id: 'v3-id', version: 3 };

describe('planCommit', () => {
	test('creates the next version on top of the current one', () => {
		const planned = planCommit(current, 3, [{ op: 'set_title', title: 'Renamed' }]);
		expect(planned.ok).toBe(true);
		expect(planned.data).toMatchObject({ parentVersionId: 'v3-id', version: 4 });
		expect(planned.data?.content.title).toBe('Renamed');
	});

	test('returns a conflict for an outdated base version', () => {
		const planned = planCommit(current, 2, [{ op: 'set_title', title: 'Renamed' }]);
		expect(planned.error?.code).toBe('conflict');
	});

	test('returns a conflict for a base version ahead of the current one', () => {
		expect(planCommit(current, 4, [{ op: 'set_title', title: 'Renamed' }]).error?.code).toBe('conflict');
	});

	test('returns invalid_operations when the operations change nothing', () => {
		expect(planCommit(current, 3, [{ op: 'set_title', title: 'Notes' }]).error?.code).toBe('invalid_operations');
	});

	test('returns invalid_operations when an operation cannot be applied', () => {
		const planned = planCommit(current, 3, [{ id: 'missing', op: 'delete' }]);
		expect(planned.error?.code).toBe('invalid_operations');
		expect(planned.error?.issues.length).toBeGreaterThan(0);
	});
});
