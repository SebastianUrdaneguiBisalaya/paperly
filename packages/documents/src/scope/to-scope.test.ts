import { describe, expect, test } from 'bun:test';
import { documentScopeSchema, MAX_SCOPE_DOCUMENTS } from './schemas';
import { toScope } from './to-scope';

const A = '0198c0a0-0000-7000-8000-000000000001';
const B = '0198c0a0-0000-7000-8000-000000000002';
const C = '0198c0a0-0000-7000-8000-000000000003';

describe('documentScopeSchema', () => {
	test('drops repeated ids and keeps the order', () => {
		expect(documentScopeSchema.parse([B, A, B])).toEqual([B, A]);
	});

	test('rejects an empty scope', () => {
		expect(documentScopeSchema.safeParse([]).success).toBe(false);
	});

	test('rejects malformed ids and too many documents', () => {
		expect(documentScopeSchema.safeParse(['not-a-uuid']).success).toBe(false);
		expect(documentScopeSchema.safeParse(Array.from({ length: MAX_SCOPE_DOCUMENTS + 1 }, () => A)).success).toBe(false);
	});
});

describe('toScope', () => {
	test('keeps only the processed documents as searchable, in the order given', () => {
		const scope = toScope(
			[C, A, B],
			[
				{ id: A, status: 'ready' },
				{ id: B, status: 'processing' },
				{ id: C, status: 'ready' },
			]
		);
		expect(scope).toEqual({ data: { documentIds: [C, A, B], readyIds: [C, A] }, ok: true });
	});

	test('is not found when a document is missing from the workspace', () => {
		const scope = toScope([A, B], [{ id: A, status: 'ready' }]);
		expect(scope.ok).toBe(false);
		if (!scope.ok) expect(scope.error.code).toBe('not_found');
	});
});
