import { describe, expect, test } from 'bun:test';
import type { AiStreamEvent, ReportDocument } from '@paperly/report-blocks';
import { mockStreamingModel } from '../testing/mock-model';
import { formatVersionLog, revisionPrompt } from './context';
import type { RevisionElement } from './output-schema';
import { reviseReport } from './revise-report';

const documentId = '0b9c7a4e-5d1f-4c2a-9e3b-1f2d3c4b5a69';
const citation = { blockIds: ['p3-b0'], documentId, documentName: 'Annual report.pdf', page: 3 };
const sources = [{ citation, content: 'Revenue grew 12% in 2026.' }];
const FAR_TAIL = 'this tail is far from the selection and must not be sent in full';

const report: ReportDocument = {
	blocks: [
		{ content: [{ text: 'Results', type: 'text' }], id: 'h1', props: { level: 2 }, type: 'heading' },
		{ content: [{ text: 'Revenue grew.', type: 'text' }], id: 'p1', props: {}, type: 'paragraph' },
		{ content: [{ text: 'Costs fell.', type: 'text' }], id: 'p2', props: {}, type: 'paragraph' },
		{ content: [{ text: 'Outlook', type: 'text' }], id: 'h2', props: { level: 2 }, type: 'heading' },
		{ content: [{ text: `${'Long paragraph about the outlook. '.repeat(5)}${FAR_TAIL}`, type: 'text' }], id: 'p3', props: {}, type: 'paragraph' },
	],
	title: 'Annual results',
};

const context = { document: report, instruction: 'Rewrite the first paragraph', selection: ['p1'], sources, versionLog: [] };

function element(overrides: Partial<RevisionElement>): RevisionElement {
	return { afterId: '', blockId: '', data: '', level: 2, op: 'insert', sources: [], text: '', type: 'paragraph', ...overrides };
}

function answer(elements: readonly RevisionElement[]): string {
	return JSON.stringify({ elements });
}

describe('revisionPrompt', () => {
	test('sends the outline, the selected blocks with their neighbors and the sources, not the whole report', () => {
		const prompt = revisionPrompt(context);
		for (const id of ['h1', 'p1', 'p2', 'h2', 'p3']) expect(prompt).toContain(`[${id}]`);
		expect(prompt).toContain('Revenue grew.');
		expect(prompt).toContain('Costs fell.');
		expect(prompt).toContain('[1] Annual report.pdf, page 3');
		expect(prompt).not.toContain(FAR_TAIL);
	});

	test('sends no block in full without a selection', () => {
		expect(revisionPrompt({ ...context, selection: [] })).toContain('None: the instruction applies to the report as a whole.');
	});
});

describe('formatVersionLog', () => {
	test('summarizes each version like git log', () => {
		const log = formatVersionLog([
			{
				message: 'Add a conclusion',
				operations: [
					{ afterId: 'p2', block: { id: 'n1', props: {}, type: 'paragraph' }, op: 'insert' },
					{ id: 'p2', op: 'delete' },
				],
				origin: 'ai_revise',
				version: 3,
			},
			{ message: null, operations: [{ op: 'set_title', title: 'New' }], origin: 'user_edit', version: 2 },
		]);
		expect(log).toBe('v3 ai_revise "Add a conclusion": insert 1, delete p2\nv2 user_edit: rename');
	});
});

describe('reviseReport', () => {
	test('streams each operation as it is complete and maps citations', async () => {
		const events: AiStreamEvent[] = [];
		const model = mockStreamingModel(
			answer([
				element({ blockId: 'p1', op: 'update', sources: [1, 7], text: 'Revenue grew 12%.' }),
				element({ afterId: 'p2', op: 'insert', text: 'A strong year.' }),
				element({ blockId: 'p2', op: 'delete' }),
			])
		);

		const revised = await reviseReport({ ...context, model, onEvent: event => void events.push(event) });

		expect(revised.ok).toBe(true);
		expect(revised.data?.usage).toMatchObject({ inputTokens: 1200, outputTokens: 300 });
		expect(events.map(event => (event.type === 'operation' ? event.operation.op : event.type))).toEqual(['update', 'insert', 'delete']);
		expect(revised.data?.operations[0]).toEqual({
			content: [
				{ text: 'Revenue grew 12%.', type: 'text' },
				{ props: citation, type: 'citation' },
			],
			id: 'p1',
			op: 'update',
			props: {},
			type: 'paragraph',
		});
	});

	test('stops with invalid_output on an operation that targets an unknown block', async () => {
		const events: AiStreamEvent[] = [];
		const model = mockStreamingModel(answer([element({ blockId: 'p1', op: 'update', text: 'Fine.' }), element({ blockId: 'missing', op: 'delete' })]));

		const revised = await reviseReport({ ...context, model, onEvent: event => void events.push(event) });

		expect(revised.error?.code).toBe('invalid_output');
		expect(events).toHaveLength(1);
	});

	test('rejects a table without valid props', async () => {
		const model = mockStreamingModel(answer([element({ afterId: 'p1', data: '{"columns": ["A"], "rows": [["1", "2"]]}', op: 'insert', type: 'table' })]));
		expect((await reviseReport({ ...context, model })).error?.code).toBe('invalid_output');
	});
});
