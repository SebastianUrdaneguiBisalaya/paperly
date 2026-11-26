import { describe, expect, test } from 'bun:test';
import type { ChartProps, ReportDocument } from '@paperly/report-blocks';
import { renderReportPdf } from './render-pdf';

const report: ReportDocument = {
	blocks: [
		{ content: [{ text: 'Findings', type: 'text' }], id: 'h1', props: { level: 2 }, type: 'heading' },
		{
			content: [
				{ text: 'Revenue grew.', type: 'text' },
				{ props: { blockIds: ['b-4'], documentId: '0b8f7c1e-4a2d-4c9b-9f3e-2a1b5c6d7e8f', documentName: 'Q3.pdf', page: 4 }, type: 'citation' },
			],
			id: 'p1',
			props: {},
			type: 'paragraph',
		},
		{ id: 't1', props: { columns: ['Quarter', 'Revenue'], rows: [['Q3', '112']] }, type: 'table' },
		{ id: 'c1', props: { categories: ['Q2', 'Q3'], kind: 'bar', series: [{ name: 'Revenue', values: [100, 112] }], title: 'Revenue' }, type: 'chart' },
	],
	title: 'Quarterly review',
};

describe('renderReportPdf', () => {
	test('renders every report block kind to a PDF', async () => {
		const pdf = await renderReportPdf(report);
		expect(pdf.ok).toBe(true);
		expect(new TextDecoder().decode(pdf.data?.slice(0, 5))).toBe('%PDF-');
	});

	test('draws every chart kind, with several series', async () => {
		const series = [
			{ name: 'Revenue', values: [100, 112, 130] },
			{ name: 'Costs', values: [80, 76, -10] },
		];
		const kinds: readonly ChartProps['kind'][] = ['bar', 'line', 'area', 'pie'];
		const charts: ReportDocument = {
			blocks: kinds.map(kind => ({ id: kind, props: { categories: ['Q1', 'Q2', 'Q3'], kind, series, title: `${kind} chart` }, type: 'chart' })),
			title: 'Charts',
		};
		const pdf = await renderReportPdf(charts);
		expect(pdf.ok).toBe(true);
	});

	test('returns render_error for an invalid report', async () => {
		const pdf = await renderReportPdf({ blocks: [{ id: 'x', props: {}, type: 'callout' }], title: 'Broken' });
		expect(pdf.error?.code).toBe('render_error');
	});
});
