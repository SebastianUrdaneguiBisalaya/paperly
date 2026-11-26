import { describe, expect, test } from 'bun:test';
import type { ChatEntry } from './entries';
import { chatErrorCode, mergeEntries } from './use-conversation-chat';

function entry(id: string, role: ChatEntry['role'], text: string): ChatEntry {
	return { citations: new Map(), id, parts: [{ text, type: 'text' }], role };
}

describe('mergeEntries', () => {
	test('appends the live messages that are not stored yet', () => {
		const history = [entry('h1', 'user', 'Hi'), entry('h2', 'assistant', 'Hello')];
		const live = [entry('l1', 'user', 'What changed?'), entry('l2', 'assistant', 'Costs fell.')];
		expect(mergeEntries(history, live).map(item => item.id)).toEqual(['h1', 'h2', 'l1', 'l2']);
	});

	test('drops live messages once their stored copies are loaded', () => {
		const history = [entry('h1', 'user', 'What changed?'), entry('h2', 'assistant', 'Costs fell.')];
		const live = [entry('l1', 'user', 'What changed?'), entry('l2', 'assistant', 'Costs fell.')];
		expect(mergeEntries(history, live).map(item => item.id)).toEqual(['h1', 'h2']);
	});

	test('keeps a live answer that is not stored yet after its question is', () => {
		const history = [entry('h1', 'user', 'What changed?')];
		const live = [entry('l1', 'user', 'What changed?'), entry('l2', 'assistant', 'Costs fell.')];
		expect(mergeEntries(history, live).map(item => item.id)).toEqual(['h1', 'l2']);
	});
});

describe('chatErrorCode', () => {
	test('reads the envelope code thrown by the transport', () => {
		expect(chatErrorCode(new Error(JSON.stringify({ error: { code: 'quota_exceeded', issues: [], message: 'No credits.' }, ok: false })))).toBe('quota_exceeded');
		expect(chatErrorCode(new Error('Failed to fetch'))).toBe('network_error');
		expect(chatErrorCode(undefined)).toBeNull();
	});
});
