import { describe, expect, test } from 'bun:test';
import type { ReportDocument } from './document';
import { applyReportOperations, diffReports, validateReport } from './document';
import { operationsSchema } from './operations-schema';

const DOCUMENT_ID = '0b8f7c1e-4a2d-4c9b-9f3e-2a1b5c6d7e8f';

const report: ReportDocument = {
	blocks: [
		{ content: [{ text: 'Findings', type: 'text' }], id: 'h1', props: { level: 2 }, type: 'heading' },
		{
			content: [
				{ text: 'Revenue grew 12%', type: 'text' },
				{ props: { blockIds: ['b-4'], documentId: DOCUMENT_ID, documentName: 'Q3.pdf', page: 4 }, type: 'citation' },
			],
			id: 'p1',
			props: {},
			type: 'paragraph',
		},
		{
			id: 't1',
			props: {
				columns: ['Quarter', 'Revenue'],
				rows: [
					['Q2', '100'],
					['Q3', '112'],
				],
			},
			type: 'table',
		},
		{ id: 'c1', props: { categories: ['Q2', 'Q3'], kind: 'bar', series: [{ name: 'Revenue', values: [100, 112] }], title: null }, type: 'chart' },
	],
	title: 'Quarterly review',
};

describe('validateReport', () => {
	test('accepts headings, paragraphs with citations, tables and charts', () => {
		const result = validateReport(report);
		expect(result.ok).toBe(true);
		expect(result.data?.blocks.map(block => block.type)).toEqual(['heading', 'paragraph', 'table', 'chart']);
	});

	test('rejects unknown block types', () => {
		const result = validateReport({ ...report, blocks: [{ id: 'x', props: {}, type: 'callout' }] });
		expect(result.error?.code).toBe('invalid_document');
		expect(result.error?.issues.join('\n')).toContain('Unknown block type "callout"');
	});

	test('rejects a table row without one cell per column', () => {
		const result = validateReport({ ...report, blocks: [{ id: 't1', props: { columns: ['A', 'B'], rows: [['only one']] }, type: 'table' }] });
		expect(result.error?.code).toBe('invalid_document');
		expect(result.error?.issues.join('\n')).toContain('one cell per column');
	});

	test('rejects a chart series without one value per category', () => {
		const result = validateReport({ ...report, blocks: [{ id: 'c1', props: { categories: ['Q2', 'Q3'], kind: 'line', series: [{ name: 'Revenue', values: [1] }], title: null }, type: 'chart' }] });
		expect(result.error?.code).toBe('invalid_document');
	});

	test('rejects a citation without cited blocks', () => {
		const paragraph = { content: [{ props: { blockIds: [], documentId: DOCUMENT_ID, documentName: 'Q3.pdf', page: 1 }, type: 'citation' }], id: 'p1', props: {}, type: 'paragraph' };
		const result = validateReport({ ...report, blocks: [paragraph] });
		expect(result.error?.code).toBe('invalid_document');
	});
});

describe('applyReportOperations', () => {
	test('applies a batch without mutating the input', () => {
		const result = applyReportOperations(report, [
			{ afterId: 'p1', block: { content: [{ text: 'New paragraph', type: 'text' }], id: 'p2', props: {}, type: 'paragraph' }, op: 'insert' },
			{ id: 't1', op: 'delete' },
			{ op: 'set_title', title: 'Q3 review' },
		]);
		expect(result.ok).toBe(true);
		expect(result.data?.title).toBe('Q3 review');
		expect(result.data?.blocks.map(block => block.id)).toEqual(['h1', 'p1', 'p2', 'c1']);
		expect(report.blocks).toHaveLength(4);
	});

	test('returns a typed error naming the rejected operation', () => {
		const result = applyReportOperations(report, [
			{ op: 'set_title', title: 'Ignored' },
			{ id: 'missing', op: 'delete' },
		]);
		expect(result.ok).toBe(false);
		expect(result.error?.code).toBe('unknown_block');
		expect(result.error?.operationIndex).toBe(1);
		expect(result.error?.blockId).toBe('missing');
	});

	test('rejects operations that produce invalid blocks', () => {
		const result = applyReportOperations(report, [{ id: 't1', op: 'update', props: { columns: ['A'], rows: [['1', '2']] } }]);
		expect(result.error?.code).toBe('invalid_block');
		expect(result.error?.issues.length).toBeGreaterThan(0);
	});
});

describe('diffReports', () => {
	test('returns operations that turn one report into the other', () => {
		const after = applyReportOperations(report, [
			{ id: 'c1', op: 'delete' },
			{ op: 'set_title', title: 'Renamed' },
		]);
		if (!after.ok) throw after.error;
		const replayed = applyReportOperations(report, diffReports(report, after.data));
		expect(replayed.data).toEqual(after.data);
	});
});

describe('operationsSchema', () => {
	test('accepts every operation kind', () => {
		const parsed = operationsSchema.safeParse([
			{ afterId: null, block: { content: [{ marks: [{ type: 'bold' }], text: 'Hi', type: 'text' }], id: 'n1', props: {}, type: 'paragraph' }, op: 'insert' },
			{ content: [{ text: 'Edited', type: 'text' }], id: 'p1', op: 'update' },
			{ afterId: 'h1', id: 'c1', op: 'move' },
			{ id: 't1', op: 'delete' },
			{ op: 'set_title', title: 'Renamed' },
		]);
		expect(parsed.success).toBe(true);
		if (parsed.success) expect(applyReportOperations(report, parsed.data).ok).toBe(true);
	});

	test('rejects unknown operations and empty batches', () => {
		expect(operationsSchema.safeParse([{ id: 'p1', op: 'rewrite' }]).success).toBe(false);
		expect(operationsSchema.safeParse([]).success).toBe(false);
	});
});
