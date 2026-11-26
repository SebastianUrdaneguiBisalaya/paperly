import { describe, expect, test } from 'bun:test';
import { type MessagePart, partsText, type StepContent, stepsToParts, toModelMessages } from './parts';

const created: StepContent = {
	dynamic: true,
	input: { fromConversation: true, title: 'Q3 review' },
	output: { ok: true, reportId: 'r1', runId: 'run_1', title: 'Q3 review', token: 'secret-token' },
	toolCallId: 'call_1',
	toolName: 'createReport',
	type: 'tool-result',
};

describe('stepsToParts', () => {
	test('keeps text and tool results in order, without tokens', () => {
		const parts = stepsToParts([
			[{ text: 'Creating ', type: 'text' }, { text: 'the report.', type: 'text' }, created],
			[
				{ text: '  ', type: 'text' },
				{ text: 'It is being written.', type: 'text' },
			],
		]);
		expect(parts).toEqual([
			{ text: 'Creating the report.', type: 'text' },
			{
				error: null,
				input: { fromConversation: true, title: 'Q3 review' },
				output: { ok: true, reportId: 'r1', runId: 'run_1', title: 'Q3 review' },
				toolCallId: 'call_1',
				toolName: 'createReport',
				type: 'tool',
			},
			{ text: 'It is being written.', type: 'text' },
		]);
		expect(JSON.stringify(parts)).not.toContain('secret-token');
	});

	test('stores tool errors with their message', () => {
		const parts = stepsToParts([[{ dynamic: true, error: new Error('Report not found.'), input: { reportId: 'x' }, toolCallId: 'call_2', toolName: 'reviseReport', type: 'tool-error' }]]);
		expect(parts).toEqual([{ error: 'Report not found.', input: { reportId: 'x' }, output: null, toolCallId: 'call_2', toolName: 'reviseReport', type: 'tool' }]);
	});
});

describe('partsText', () => {
	test('joins the text parts', () => {
		const parts: readonly MessagePart[] = [
			{ text: 'First.', type: 'text' },
			{ error: null, input: {}, output: {}, toolCallId: 'c', toolName: 'listReports', type: 'tool' },
			{ text: 'Second.', type: 'text' },
		];
		expect(partsText(parts)).toBe('First.\n\nSecond.');
	});
});

describe('toModelMessages', () => {
	test('replays tool calls and their results after the call', () => {
		const parts = stepsToParts([[{ text: 'Creating the report.', type: 'text' }, created], [{ text: 'It is being written.', type: 'text' }]]);
		const messages = toModelMessages([
			{ content: 'Make a report', parts: null, role: 'user' },
			{ content: 'Creating the report.\n\nIt is being written.', parts, role: 'assistant' },
			{ content: 'Plain answer', parts: null, role: 'assistant' },
		]);
		expect(messages.map(message => message.role)).toEqual(['user', 'assistant', 'tool', 'assistant', 'assistant']);
		expect(messages[1]).toEqual({
			content: [
				{ text: 'Creating the report.', type: 'text' },
				{ input: { fromConversation: true, title: 'Q3 review' }, toolCallId: 'call_1', toolName: 'createReport', type: 'tool-call' },
			],
			role: 'assistant',
		});
		expect(messages[2]).toEqual({
			content: [{ output: { type: 'json', value: { ok: true, reportId: 'r1', runId: 'run_1', title: 'Q3 review' } }, toolCallId: 'call_1', toolName: 'createReport', type: 'tool-result' }],
			role: 'tool',
		});
	});

	test('sends tool errors as error results', () => {
		const messages = toModelMessages([
			{ content: '', parts: [{ error: 'Report not found.', input: {}, output: null, toolCallId: 'c', toolName: 'reviseReport', type: 'tool' }], role: 'assistant' },
		]);
		expect(messages[1]).toMatchObject({ content: [{ output: { type: 'error-text', value: 'Report not found.' } }], role: 'tool' });
	});
});
