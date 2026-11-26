import { describe, expect, test } from 'bun:test';
import { encodeCursor } from '@paperly/database/pagination';
import { listVersionsQuerySchema } from './schemas';

describe('listVersionsQuerySchema', () => {
	test('decodes the version cursor', () => {
		expect(listVersionsQuerySchema.parse({ cursor: encodeCursor({ version: 3 }), limit: '10' })).toEqual({ cursor: { version: 3 }, limit: 10 });
	});

	test('rejects a cursor that is not a positive version', () => {
		expect(listVersionsQuerySchema.safeParse({ cursor: encodeCursor({ version: 0 }) }).success).toBe(false);
		expect(listVersionsQuerySchema.safeParse({ cursor: encodeCursor({ version: 1.5 }) }).success).toBe(false);
		expect(listVersionsQuerySchema.safeParse({ cursor: 'nope' }).success).toBe(false);
	});
});
