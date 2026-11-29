import { describe, expect, test } from 'bun:test';
import type { InfiniteData } from '@tanstack/react-query';
import type { ChatMessage, ConversationPage } from './conversations';
import type { ChatEntry } from './entries';
import { chatErrorCode, lastQuestionDocuments, mergeEntries, pendingQuestion } from './use-conversation-chat';

function entry(id: string, role: ChatEntry['role'], text: string): ChatEntry {
	return { citations: new Map(), id, parts: [{ text, type: 'text' }], role, selections: [] };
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

function stored(id: string, role: ChatMessage['role'], content: string, documentIds: readonly string[] | null = null): ChatMessage {
	return { citations: [], content, createdAt: new Date('2026-11-28T12:00:00Z'), documentIds, id, parts: [{ text: content, type: 'text' }], role, selections: [] };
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
		expect(pendingQuestion(history([stored('m1', 'user', 'What changed?')]))).toEqual({ id: 'm1', selections: [], text: 'What changed?' });
	});

	test('is null once the question is answered, without messages or history', () => {
		expect(pendingQuestion(history([stored('m1', 'user', 'What changed?'), stored('m2', 'assistant', 'Costs fell.')]))).toBeNull();
		expect(pendingQuestion(history([]))).toBeNull();
		expect(pendingQuestion(undefined)).toBeNull();
	});

	test('reads the first page, which holds the newest messages', () => {
		const data = history([stored('m3', 'user', 'And Q4?')], [stored('m1', 'user', 'What changed?'), stored('m2', 'assistant', 'Costs fell.')]);
		expect(pendingQuestion(data)).toEqual({ id: 'm3', selections: [], text: 'And Q4?' });
	});
});

describe('lastQuestionDocuments', () => {
	test('is the documents of the newest question, skipping answers', () => {
		const data = history([stored('m3', 'user', 'And Q4?', ['d2', 'd1']), stored('m4', 'assistant', 'Flat.')], [stored('m1', 'user', 'What changed?', ['d1'])]);
		expect(lastQuestionDocuments(data)).toEqual(['d2', 'd1']);
	});

	test('looks in older pages when the newest one has only answers', () => {
		const data = history([stored('m2', 'assistant', 'Costs fell.')], [stored('m1', 'user', 'What changed?', ['d1'])]);
		expect(lastQuestionDocuments(data)).toEqual(['d1']);
	});

	test('is null when the newest question has no documents, or there is no history', () => {
		expect(lastQuestionDocuments(history([stored('m1', 'user', 'What changed?')]))).toBeNull();
		expect(lastQuestionDocuments(undefined)).toBeNull();
	});
});

describe('pendingQuestion with selections', () => {
	test('keeps the selections the question was sent with', () => {
		const selection = { documentId: 'd1', documentName: 'Q3.pdf', kind: 'text', lines: 1, page: 4, text: 'Revenue grew 12%' } as const;
		const message = { ...stored('m1', 'user', 'Why?'), selections: [selection] };
		expect(pendingQuestion(history([message]))?.selections).toEqual([selection]);
	});
});
