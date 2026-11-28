import { describe, expect, test } from 'bun:test';
import type { TransportRequest, TransportResponse } from '@upflowi/core';
import { withHeaders } from './presigned-put';

describe('withHeaders', () => {
	test('adds the signed headers to every request', async () => {
		const sent: TransportRequest[] = [];
		const base = {
			send: (request: TransportRequest): Promise<TransportResponse> => {
				sent.push(request);
				return Promise.resolve({ body: '', headers: {}, status: 200 });
			},
		};
		await withHeaders(base, { 'Content-Type': 'application/pdf' }).send({ headers: { 'X-Other': '1' }, method: 'PUT', url: 'https://s3.example/a' });
		expect(sent[0]?.headers).toEqual({ 'Content-Type': 'application/pdf', 'X-Other': '1' });
		expect(sent[0]?.method).toBe('PUT');
	});
});
