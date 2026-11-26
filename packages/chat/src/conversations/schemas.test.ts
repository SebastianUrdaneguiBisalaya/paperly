import { describe, expect, test } from 'bun:test';
import { encodeCursor } from '@paperly/database/pagination';
import { conversationMessagesQuerySchema, listConversationsQuerySchema, MAX_CONVERSATION_QUERY_LENGTH, MAX_CONVERSATION_TITLE_LENGTH, renameConversationBodySchema } from './schemas';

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
