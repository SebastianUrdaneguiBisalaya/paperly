import { describe, expect, test } from 'bun:test';
import type { ReportDocument } from '../document/document';
import { pickReportBlocks, reportMarkdown, reportOutline } from './context';

const report: ReportDocument = {
	blocks: [
		{ content: [{ text: 'Findings', type: 'text' }], id: 'h1', props: { level: 2 }, type: 'heading' },
		{
			content: [
				{ text: 'Revenue grew', type: 'text' },
				{ props: { blockIds: ['b-4'], documentId: '0b8f7c1e-4a2d-4c9b-9f3e-2a1b5c6d7e8f', documentName: 'Q3.pdf', page: 4 }, type: 'citation' },
			],
			id: 'p1',
			props: {},
			type: 'paragraph',
		},
		{ id: 't1', props: { columns: ['Quarter', 'A|B'], rows: [['Q3', '112']] }, type: 'table' },
		{ id: 'c1', props: { categories: ['Q2', 'Q3'], kind: 'bar', series: [{ name: 'Revenue', values: [100, 112] }], title: 'Revenue' }, type: 'chart' },
	],
	title: 'Quarterly review',
};

describe('report context', () => {
	test('the outline lists every block id', () => {
		const text = reportOutline(report);
		for (const id of ['h1', 'p1', 't1', 'c1']) expect(text).toContain(`[${id}]`);
	});

	test('citations read as the document and page', () => {
		expect(reportMarkdown(report)).toContain('[Q3.pdf, p. 4]');
	});

	test('tables and charts become Markdown tables the model can read', () => {
		const markdown = reportMarkdown(pickReportBlocks(report, ['t1', 'c1']));
		expect(markdown).toContain('| Quarter | A\\|B |');
		expect(markdown).toContain('bar chart: Revenue');
		expect(markdown).toContain('| Q3 | 112 |');
		expect(markdown).not.toContain('Findings');
	});

	test('picks neighbors of the selected blocks', () => {
		expect(pickReportBlocks(report, ['p1'], { neighbors: 1 }).map(block => block.id)).toEqual(['h1', 'p1', 't1']);
	});
});
