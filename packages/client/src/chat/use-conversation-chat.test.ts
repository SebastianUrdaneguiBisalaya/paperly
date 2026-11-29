import { describe, expect, test } from 'bun:test';
import type { InfiniteData } from '@tanstack/react-query';
import type { ChatMessage, ConversationPage } from './conversations';
import type { ChatEntry } from './entries';
import { chatErrorCode, mergeEntries, pendingQuestion } from './use-conversation-chat';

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

function stored(id: string, role: ChatMessage['role'], content: string): ChatMessage {
	return { citations: [], content, createdAt: new Date('2026-11-28T12:00:00Z'), id, parts: [{ text: content, type: 'text' }], role };
}

function history(...pages: readonly (readonly ChatMessage[])[]): InfiniteData<ConversationPage> {
	return {
		pageParams: pages.map(() => null),
		pages: pages.map(items => ({
			createdAt: new Date('2026-11-28T12:00:00Z'),
			id: 'c1',
			messages: { items, nextCursor: null, total: items.length },
			title: 'Q3',
			updatedAt: new Date('2026-11-28T12:00:00Z'),
		})),
	};
}

describe('pendingQuestion', () => {
	test('is the newest message when it is a question', () => {
		expect(pendingQuestion(history([stored('m1', 'user', 'What changed?')]))).toEqual({ id: 'm1', text: 'What changed?' });
	});

	test('is null once the question is answered, without messages or history', () => {
		expect(pendingQuestion(history([stored('m1', 'user', 'What changed?'), stored('m2', 'assistant', 'Costs fell.')]))).toBeNull();
		expect(pendingQuestion(history([]))).toBeNull();
		expect(pendingQuestion(undefined)).toBeNull();
	});

	test('reads the first page, which holds the newest messages', () => {
		const data = history([stored('m3', 'user', 'And Q4?')], [stored('m1', 'user', 'What changed?'), stored('m2', 'assistant', 'Costs fell.')]);
		expect(pendingQuestion(data)).toEqual({ id: 'm3', text: 'And Q4?' });
	});
});
