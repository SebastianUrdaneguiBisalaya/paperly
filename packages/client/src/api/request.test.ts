import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { readEnvelope } from './request';

const schema = z.object({ createdAt: z.coerce.date(), id: z.string() });

function json(body: object, status = 200): Response {
	return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' }, status });
}

describe('readEnvelope', () => {
	test('returns the validated data of a success', async () => {
		const result = await readEnvelope(schema, json({ data: { createdAt: '2026-11-25T00:00:00.000Z', id: 'w1' }, ok: true }));
		expect(result).toEqual({ data: { createdAt: new Date('2026-11-25T00:00:00.000Z'), id: 'w1' }, ok: true });
	});

	test('returns the envelope error with its code and issues', async () => {
		const result = await readEnvelope(schema, json({ error: { code: 'validation_error', issues: ['name: Required.'], message: 'Invalid request.' }, ok: false }, 422));
		if (result.ok) throw new Error('Expected a failure.');
		expect(result.error.code).toBe('validation_error');
		expect(result.error.message).toBe('Invalid request.');
		expect(result.error.issues).toEqual(['name: Required.']);
	});

	test('rejects success data that does not match the schema', async () => {
		const result = await readEnvelope(schema, json({ data: { id: 1 }, ok: true }));
		expect(result.ok ? null : result.error.code).toBe('invalid_response');
	});

	test('rejects unknown error codes and bodies that are not JSON', async () => {
		const unknownCode = await readEnvelope(schema, json({ error: { code: 'teapot', issues: [], message: 'No.' }, ok: false }, 418));
		const notJson = await readEnvelope(schema, new Response('<html>Bad gateway</html>', { status: 502 }));
		expect(unknownCode.ok ? null : unknownCode.error.code).toBe('invalid_response');
		expect(notJson.ok ? null : notJson.error.code).toBe('invalid_response');
	});
});
