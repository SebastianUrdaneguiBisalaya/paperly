import { describe, expect, test } from 'bun:test';
import { listDocumentsQuerySchema, MAX_DOCUMENT_QUERY_LENGTH } from './schemas';

describe('listDocumentsQuerySchema', () => {
	test('trims q and drops it when empty', () => {
		expect(listDocumentsQuerySchema.parse({ q: '  Thesis ' }).q).toBe('Thesis');
		expect(listDocumentsQuerySchema.parse({ q: '   ' }).q).toBeUndefined();
	});

	test('rejects a q that is too long', () => {
		expect(listDocumentsQuerySchema.safeParse({ q: 'a'.repeat(MAX_DOCUMENT_QUERY_LENGTH + 1) }).success).toBe(false);
	});

	test('keeps the page validation', () => {
		expect(listDocumentsQuerySchema.safeParse({ cursor: 'nope' }).success).toBe(false);
		expect(listDocumentsQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
	});
});
