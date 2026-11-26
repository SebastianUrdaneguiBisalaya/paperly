import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { cursorQuerySchema, DEFAULT_PAGE_LIMIT, decodeCursor, encodeCursor, escapeLike, MAX_PAGE_LIMIT, pageCursorSchema, pageOf, pageQuerySchema, toPage } from './cursor';

const cursor = { at: '2026-11-26 04:51:33.123456+00', id: '0b6f1c1e-6a3e-4a8e-9f3b-2f1a7c9d4e5b' };

function row(index: number) {
	return { cursorAt: `2026-11-26 04:51:${String(59 - index).padStart(2, '0')}.000001+00`, id: `0b6f1c1e-6a3e-4a8e-9f3b-2f1a7c9d4e${String(index).padStart(2, '0')}`, name: `doc-${index}` };
}

describe('cursor encoding', () => {
	test('round-trips and keeps the microseconds', () => {
		expect(decodeCursor(encodeCursor(cursor), pageCursorSchema)).toEqual(cursor);
	});

	test('rejects malformed cursors', () => {
		expect(decodeCursor('not-a-cursor', pageCursorSchema)).toBeNull();
		expect(decodeCursor(Buffer.from('{"at":"yesterday","id":"x"}').toString('base64url'), pageCursorSchema)).toBeNull();
		expect(decodeCursor(Buffer.from(JSON.stringify({ ...cursor, at: "2026-11-26'; drop table documents; --" })).toString('base64url'), pageCursorSchema)).toBeNull();
	});
});

describe('pageQuerySchema', () => {
	test('defaults the limit and decodes the cursor', () => {
		expect(pageQuerySchema.parse({})).toEqual({ limit: DEFAULT_PAGE_LIMIT });
		expect(pageQuerySchema.parse({ cursor: encodeCursor(cursor), limit: '5' })).toEqual({ cursor, limit: 5 });
	});

	test('rejects an invalid cursor or limit', () => {
		expect(pageQuerySchema.safeParse({ cursor: 'nope' }).success).toBe(false);
		for (const limit of ['0', String(MAX_PAGE_LIMIT + 1), '2.5', 'ten']) expect(pageQuerySchema.safeParse({ limit }).success).toBe(false);
	});
});

describe('toPage', () => {
	test('returns a next cursor from the last item when there is an extra row', () => {
		const rows = [row(0), row(1), row(2)];
		const page = toPage(rows, 2, 3);
		expect(page.items).toEqual([
			{ id: rows[0]?.id ?? '', name: 'doc-0' },
			{ id: rows[1]?.id ?? '', name: 'doc-1' },
		]);
		expect(page.total).toBe(3);
		expect(page.nextCursor && decodeCursor(page.nextCursor, pageCursorSchema)).toEqual({ at: rows[1]?.cursorAt ?? '', id: rows[1]?.id ?? '' });
	});

	test('has no next cursor on the last page', () => {
		expect(toPage([row(0), row(1)], 2, 2).nextCursor).toBeNull();
		expect(toPage([], 2, 0)).toEqual({ items: [], nextCursor: null, total: 0 });
	});
});

describe('escapeLike', () => {
	test('escapes the wildcards and the escape character', () => {
		expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
		expect(escapeLike('Thesis')).toBe('Thesis');
	});
});

describe('a cursor by its own key', () => {
	const versionCursorSchema = z.object({ version: z.int().positive() });
	const versionQuerySchema = cursorQuerySchema(versionCursorSchema);

	test('pages by the key and decodes it back', () => {
		const page = pageOf([{ version: 9 }, { version: 8 }, { version: 7 }], 2, row => ({ version: row.version }), 3);
		expect(page.items).toEqual([{ version: 9 }, { version: 8 }]);
		expect(versionQuerySchema.parse({ cursor: page.nextCursor })).toEqual({ cursor: { version: 8 }, limit: DEFAULT_PAGE_LIMIT });
	});

	test('rejects a cursor of another shape', () => {
		expect(versionQuerySchema.safeParse({ cursor: encodeCursor(cursor) }).success).toBe(false);
		expect(versionQuerySchema.safeParse({ cursor: encodeCursor({ version: 0 }) }).success).toBe(false);
	});
});
