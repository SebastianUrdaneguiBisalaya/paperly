import { describe, expect, test } from 'bun:test';
import { mockReportModel } from '../testing/mock-model';
import { generateReport } from './generate-report';

const documentId = '0b9c7a4e-5d1f-4c2a-9e3b-1f2d3c4b5a69';
const revenue = { blockIds: ['p3-b0'], documentId, documentName: 'Annual report.pdf', page: 3 };
const costs = { blockIds: ['p7-b4'], documentId, documentName: 'Annual report.pdf', page: 7 };
const sources = [
	{ citation: revenue, content: 'Revenue grew 12% in 2026.' },
	{ citation: costs, content: 'Costs fell 3%.' },
];

describe('generateReport', () => {
	test('maps source numbers to citations and drops empty or unknown parts', async () => {
		const model = mockReportModel({
			text: JSON.stringify({
				sections: [
					{
						heading: ' Results ',
						paragraphs: [
							{ sources: [1, 2, 1, 9], text: 'Revenue grew while costs fell.' },
							{ sources: [2], text: '  ' },
						],
					},
					{ heading: 'Empty', paragraphs: [] },
				],
				summary: 'A good year.',
			}),
		});

		const result = await generateReport({ model, sources, title: 'Annual results' });

		expect(result.ok).toBe(true);
		expect(result.data?.usage).toMatchObject({ inputTokens: 4000, outputTokens: 600 });
		const content = result.data?.content;
		expect(content?.title).toBe('Annual results');
		expect(content?.blocks.map(({ content: inline, props, type }) => ({ content: inline, props, type }))).toEqual([
			{ content: [{ text: 'A good year.', type: 'text' }], props: {}, type: 'paragraph' },
			{ content: [{ text: 'Results', type: 'text' }], props: { level: 2 }, type: 'heading' },
			{
				content: [
					{ text: 'Revenue grew while costs fell.', type: 'text' },
					{ props: revenue, type: 'citation' },
					{ props: costs, type: 'citation' },
				],
				props: {},
				type: 'paragraph',
			},
		]);
		expect(new Set(content?.blocks.map(block => block.id)).size).toBe(3);
	});

	test('returns invalid_output with the usage when nothing usable is written', async () => {
		const model = mockReportModel({ text: JSON.stringify({ sections: [], summary: '' }) });

		const result = await generateReport({ model, sources, title: 'Annual results' });

		expect(result.error?.code).toBe('invalid_output');
		expect(result.error?.usage).toMatchObject({ inputTokens: 4000 });
	});

	test('returns validation_error without sources', async () => {
		const result = await generateReport({ model: mockReportModel({ text: '{}' }), sources: [], title: 'Annual results' });
		expect(result.error?.code).toBe('validation_error');
	});

	test('returns provider_error when the call fails', async () => {
		const result = await generateReport({ model: mockReportModel({ error: new Error('rate limited') }), sources, title: 'Annual results' });
		expect(result.error?.code).toBe('provider_error');
	});
});
