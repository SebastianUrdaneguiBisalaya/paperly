import { describe, expect, test } from 'bun:test';
import { listReportsQuerySchema, MAX_REPORT_QUERY_LENGTH } from './schemas';

describe('listReportsQuerySchema', () => {
	test('trims q and drops it when empty', () => {
		expect(listReportsQuerySchema.parse({ q: '  Q3 review ' }).q).toBe('Q3 review');
		expect(listReportsQuerySchema.parse({ q: '  ' }).q).toBeUndefined();
	});

	test('rejects a q that is too long, an invalid cursor or limit', () => {
		expect(listReportsQuerySchema.safeParse({ q: 'a'.repeat(MAX_REPORT_QUERY_LENGTH + 1) }).success).toBe(false);
		expect(listReportsQuerySchema.safeParse({ cursor: 'nope' }).success).toBe(false);
		expect(listReportsQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
	});
});
