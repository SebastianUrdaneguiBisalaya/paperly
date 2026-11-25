import { describe, expect, test } from 'bun:test';
import { sha256Of } from './hash';

function chunks(...parts: readonly string[]): readonly Uint8Array[] {
	const encoder = new TextEncoder();
	return parts.map(part => encoder.encode(part));
}

describe('sha256Of', () => {
	test('hashes every chunk as one stream', async () => {
		// sha256("hello world")
		expect(await sha256Of(chunks('hello', ' ', 'world'))).toBe('b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9');
	});

	test('hashes an empty stream', async () => {
		expect(await sha256Of(chunks())).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
	});
});
