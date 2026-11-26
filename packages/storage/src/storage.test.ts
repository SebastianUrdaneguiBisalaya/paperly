import { describe, expect, test } from 'bun:test';
import { Storage } from './storage';

/** Signing is local: fake static credentials, no request is sent. */
function storage(): Storage {
	const created = Storage.create({ bucket: 'paperly-test', credentials: { accessKeyId: 'AKIAEXAMPLE', secretAccessKey: 'secret' }, region: 'us-east-1' });
	if (!created.ok) throw created.error;
	return created.data;
}

describe('createUpload', () => {
	test('signs a PUT that enforces the content type and the exact size', async () => {
		const result = await storage().createUpload({ contentType: 'application/pdf', filename: 'thesis.pdf', metadata: { workspace: 'w1' }, prefix: 'documents/w1', size: 812_331 });
		if (!result.ok) throw result.error;
		const { headers, method, size, url } = result.data;
		const signed = new URL(url);

		expect(method).toBe('PUT');
		expect(headers).toEqual({ 'Content-Type': 'application/pdf' });
		expect(size).toBe(812_331);
		expect(signed.searchParams.get('X-Amz-SignedHeaders')?.split(';')).toEqual(['content-length', 'content-type', 'host']);
		expect(signed.searchParams.get('x-amz-meta-workspace')).toBe('w1');
	});

	test('leaves the empty-body checksum out of the URL', async () => {
		const result = await storage().createUpload({ contentType: 'application/pdf', filename: 'a.pdf', prefix: 'documents/w1', size: 10 });
		if (!result.ok) throw result.error;
		const keys = [...new URL(result.data.url).searchParams.keys()];
		expect(keys.some(key => key.startsWith('x-amz-checksum') || key === 'x-amz-sdk-checksum-algorithm')).toBe(false);
	});

	test('rejects a file over the size limit before signing', async () => {
		const result = await storage().createUpload({ contentType: 'application/pdf', filename: 'big.pdf', maxSize: 100, prefix: 'documents/w1', size: 101 });
		expect(result.ok ? null : result.error.code).toBe('validation_error');
	});
});
