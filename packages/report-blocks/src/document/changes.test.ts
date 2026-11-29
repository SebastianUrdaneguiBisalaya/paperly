import { describe, expect, test } from 'bun:test';
import { diffPayload, reportChanged } from './changes';
import type { ReportDocument } from './document';

const report: ReportDocument = {
	blocks: [{ content: [{ text: 'Hello', type: 'text' }], id: 'p1', props: {}, type: 'paragraph' }],
	title: 'Notes',
};

describe('diffPayload', () => {
	test('keeps only the keys whose values changed', () => {
		expect(diffPayload({ name: 'A', tags: ['x'] }, { name: 'A', tags: ['y'] })).toEqual({ tags: ['y'] });
	});

	test('is empty when the values are equal, even as new objects', () => {
		expect(diffPayload({ name: 'A', tags: ['x'] }, { name: 'A', tags: ['x'] })).toEqual({});
	});
});

describe('reportChanged', () => {
	test('is false for an equal report built again', () => {
		expect(reportChanged(report, structuredClone(report))).toBe(false);
	});

	test('is true when a block or the title changes', () => {
		const edited: ReportDocument = { ...report, blocks: [{ content: [{ text: 'Hello!', type: 'text' }], id: 'p1', props: {}, type: 'paragraph' }] };
		expect(reportChanged(report, edited)).toBe(true);
		expect(reportChanged(report, { ...report, title: 'Renamed' })).toBe(true);
	});
});
