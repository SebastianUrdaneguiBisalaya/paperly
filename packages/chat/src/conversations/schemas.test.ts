import { describe, expect, test } from 'bun:test';
import { encodeCursor } from '@paperly/database/pagination';
import { MAX_IMAGE_SELECTIONS, MAX_MESSAGE_CHARS, MAX_SELECTIONS } from '../answers/schemas';
import {
	conversationMessagesQuerySchema,
	createConversationBodySchema,
	FIRST_MESSAGE_TITLE_LENGTH,
	listConversationsQuerySchema,
	MAX_CONVERSATION_QUERY_LENGTH,
	MAX_CONVERSATION_TITLE_LENGTH,
	renameConversationBodySchema,
	titleFromMessage,
} from './schemas';

const cursor = { at: '2026-11-26 04:51:33.123456+00', id: '0b6f1c1e-6a3e-4a8e-9f3b-2f1a7c9d4e5b' };

describe('listConversationsQuerySchema', () => {
	test('trims q and drops it when empty', () => {
		expect(listConversationsQuerySchema.parse({ q: '  Budget ' }).q).toBe('Budget');
		expect(listConversationsQuerySchema.parse({ q: '  ' }).q).toBeUndefined();
	});

	test('rejects a q that is too long, an invalid cursor or limit', () => {
		expect(listConversationsQuerySchema.safeParse({ q: 'a'.repeat(MAX_CONVERSATION_QUERY_LENGTH + 1) }).success).toBe(false);
		expect(listConversationsQuerySchema.safeParse({ cursor: 'nope' }).success).toBe(false);
		expect(listConversationsQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
	});
});

describe('conversationMessagesQuerySchema', () => {
	test('decodes the cursor of an older page', () => {
		expect(conversationMessagesQuerySchema.parse({ cursor: encodeCursor(cursor), limit: '10' })).toEqual({ cursor, limit: 10 });
	});
});

describe('renameConversationBodySchema', () => {
	test('trims the title', () => {
		expect(renameConversationBodySchema.parse({ title: '  Q3 budget  ' })).toEqual({ title: 'Q3 budget' });
	});

	test('rejects a missing, blank or too long title', () => {
		expect(renameConversationBodySchema.safeParse({}).success).toBe(false);
		expect(renameConversationBodySchema.safeParse({ title: '   ' }).success).toBe(false);
		expect(renameConversationBodySchema.safeParse({ title: 'a'.repeat(MAX_CONVERSATION_TITLE_LENGTH + 1) }).success).toBe(false);
	});
});

const DOCUMENT_ID = '0198c0a0-0000-7000-8000-000000000001';

describe('createConversationBodySchema', () => {
	test('trims the first message', () => {
		expect(createConversationBodySchema.parse({ content: '  What changed in Q3?  ', documentIds: [DOCUMENT_ID] })).toEqual({
			content: 'What changed in Q3?',
			documentIds: [DOCUMENT_ID],
			selections: [],
		});
	});

	test('rejects a missing, blank or too long first message', () => {
		expect(createConversationBodySchema.safeParse({ documentIds: [DOCUMENT_ID] }).success).toBe(false);
		expect(createConversationBodySchema.safeParse({ content: '   ', documentIds: [DOCUMENT_ID] }).success).toBe(false);
		expect(createConversationBodySchema.safeParse({ content: 'a'.repeat(MAX_MESSAGE_CHARS + 1), documentIds: [DOCUMENT_ID] }).success).toBe(false);
	});

	test('rejects a first message without documents', () => {
		expect(createConversationBodySchema.safeParse({ content: 'What changed in Q3?' }).success).toBe(false);
		expect(createConversationBodySchema.safeParse({ content: 'What changed in Q3?', documentIds: [] }).success).toBe(false);
	});
});

describe('titleFromMessage', () => {
	test('keeps a short message on one line', () => {
		expect(titleFromMessage('What changed\n\nin Q3?')).toBe('What changed in Q3?');
	});

	test('cuts a long message without a trailing space', () => {
		const title = titleFromMessage(`${'a'.repeat(FIRST_MESSAGE_TITLE_LENGTH - 1)} and more`);
		expect(title).toBe('a'.repeat(FIRST_MESSAGE_TITLE_LENGTH - 1));
		expect(title.length).toBeLessThanOrEqual(FIRST_MESSAGE_TITLE_LENGTH);
	});
});

describe('createConversationBodySchema with selections', () => {
	const selection = { documentId: '0b6f1c1e-6a3e-4a8e-9f3b-2f1a7c9d4e5b', kind: 'text', page: 4, text: '  Revenue grew 12%  ' };
	const image = { documentId: '0b6f1c1e-6a3e-4a8e-9f3b-2f1a7c9d4e5b', key: 'private/workspaces/w/documents/d/selections/a.png', kind: 'image', page: 2, source: 'area' };
	const body = (selections: readonly object[]) => ({ content: 'Why?', documentIds: [DOCUMENT_ID], selections });

	test('accepts selections and trims their text', () => {
		expect(createConversationBodySchema.parse(body([selection, image])).selections[0]).toMatchObject({ text: 'Revenue grew 12%' });
	});

	test('rejects a text with a malformed document, page or empty text', () => {
		expect(createConversationBodySchema.safeParse(body([{ ...selection, documentId: 'nope' }])).success).toBe(false);
		expect(createConversationBodySchema.safeParse(body([{ ...selection, page: 0 }])).success).toBe(false);
		expect(createConversationBodySchema.safeParse(body([{ ...selection, text: '  ' }])).success).toBe(false);
	});

	test('accepts a figure or an area, and rejects an image without its key or with an unknown source', () => {
		expect(createConversationBodySchema.safeParse(body([{ ...image, blockId: 'p2-b3', source: 'figure' }])).success).toBe(true);
		expect(createConversationBodySchema.safeParse(body([{ ...image, key: '' }])).success).toBe(false);
		expect(createConversationBodySchema.safeParse(body([{ ...image, source: 'page' }])).success).toBe(false);
	});

	test(`accepts up to ${MAX_SELECTIONS} selections, of which ${MAX_IMAGE_SELECTIONS} images`, () => {
		expect(createConversationBodySchema.safeParse(body([image, image, image, selection, selection])).success).toBe(true);
		expect(createConversationBodySchema.safeParse(body([image, image, image, selection, selection, selection])).success).toBe(false);
		expect(createConversationBodySchema.safeParse(body([image, image, image, image])).success).toBe(false);
	});
});
