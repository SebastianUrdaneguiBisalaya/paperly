import { describe, expect, test } from 'bun:test';
import type { UIMessage } from 'ai';
import type { ChatMessage } from './conversations';
import { type ChatCitation, citationNumber, fromStoredMessage, fromUIMessage, linkCitations } from './entries';

function citation(number: number): ChatCitation {
	return { blockIds: [`b${number}`], documentId: 'd1', documentName: 'Thesis.pdf', number, page: number };
}

const cited = new Map([1, 2, 3].map(number => [number, citation(number)]));

describe('linkCitations', () => {
	test('links single and grouped citations', () => {
		expect(linkCitations('Grew 12% [1]. Costs fell [2, 3].', cited)).toBe('Grew 12% [1](#cite-1). Costs fell [2](#cite-2)[3](#cite-3).');
	});

	test('leaves numbers that are not cited and existing links alone', () => {
		expect(linkCitations('See [7] and [1](https://x.dev).', cited)).toBe('See [7] and [1](https://x.dev).');
	});
});

describe('citationNumber', () => {
	test('reads only citation links', () => {
		expect(citationNumber('#cite-2')).toBe(2);
		expect(citationNumber('https://x.dev')).toBeNull();
		expect(citationNumber(undefined)).toBeNull();
	});
});

describe('fromStoredMessage', () => {
	test('keeps text, report actions and citations by position', () => {
		const message: ChatMessage = {
			citations: [{ blockIds: ['b9'], chunkId: 'c1', documentId: 'd1', documentName: 'Thesis.pdf', page: 4, position: 1 }],
			content: 'Done [1].',
			documentIds: null,
			createdAt: new Date(0),
			id: 'm1',
			parts: [
				{ error: null, input: { title: 'Q3' }, output: { ok: true, reportId: 'r1', runId: 'run1' }, toolCallId: 't1', toolName: 'createReport', type: 'tool' },
				{ text: 'Done [1].', type: 'text' },
			],
			role: 'assistant',
			selections: [],
		};
		const entry = fromStoredMessage(message);
		expect(entry.parts).toEqual([
			{ action: { error: null, kind: 'create', reportId: 'r1', runId: 'run1', state: 'done', token: null }, type: 'report' },
			{ text: 'Done [1].', type: 'text' },
		]);
		expect(entry.citations.get(1)?.page).toBe(4);
	});

	test('marks a report the tool could not start as failed', () => {
		const message: ChatMessage = {
			citations: [],
			content: '',
			documentIds: null,
			createdAt: new Date(0),
			id: 'm2',
			parts: [{ error: null, input: {}, output: { error: 'No credits left.', ok: false }, toolCallId: 't2', toolName: 'reviseReport', type: 'tool' }],
			role: 'assistant',
			selections: [],
		};
		expect(fromStoredMessage(message).parts[0]).toEqual({ action: { error: 'No credits left.', kind: 'revise', reportId: null, runId: null, state: 'failed', token: null }, type: 'report' });
	});
});

describe('fromUIMessage', () => {
	test('reads the streamed sources, text and a running report tool', () => {
		const message: UIMessage = {
			id: 'u1',
			parts: [
				{
					data: [
						{ blockIds: ['b1'], chunkId: 'c1', documentId: 'd1', documentName: 'Thesis.pdf', number: 1, page: 2 },
						{ blockIds: ['b2'], chunkId: 'c2', documentId: 'd1', documentName: 'Thesis.pdf', number: 2, page: 5 },
					],
					type: 'data-sources',
				},
				{ input: { title: 'Q3' }, state: 'input-available', toolCallId: 't1', type: 'tool-createReport' },
				{ text: 'Working on it ', type: 'text' },
				{ text: '[1].', type: 'text' },
			],
			role: 'assistant',
		};
		const entry = fromUIMessage(message);
		// Source 2 was retrieved but not cited.
		expect([...entry.citations.keys()]).toEqual([1]);
		expect(entry.parts).toEqual([
			{ action: { error: null, kind: 'create', reportId: null, runId: null, state: 'running', token: null }, type: 'report' },
			{ text: 'Working on it [1].', type: 'text' },
		]);
	});
});

describe('fromUIMessage with selections', () => {
	test('reads the selections a question was sent with from its metadata', () => {
		const selection = { documentId: 'd1', documentName: 'Q3.pdf', kind: 'text', lines: 1, page: 4, text: 'Revenue grew 12%' } as const;
		const message: UIMessage = { id: 'u1', metadata: { selections: [selection] }, parts: [{ text: 'Why?', type: 'text' }], role: 'user' };
		expect(fromUIMessage(message).selections).toEqual([selection]);
	});
});
