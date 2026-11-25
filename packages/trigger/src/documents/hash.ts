/**
 * SHA-256 of stored files, computed while streaming them, so a large file is
 * never held in memory.
 *
 * @module
 */

import { createHash } from 'node:crypto';

/**
 * Hex SHA-256 of a stream of bytes.
 *
 * @param chunks - The bytes, chunk by chunk.
 */
export async function sha256Of(chunks: AsyncIterable<Uint8Array> | Iterable<Uint8Array>): Promise<string> {
	const hash = createHash('sha256');
	for await (const chunk of chunks) hash.update(chunk);
	return hash.digest('hex');
}

/**
 * Hex SHA-256 of the file behind a (presigned) URL. Throws when it cannot be
 * downloaded, so the task attempt fails and is retried.
 *
 * @param url - The file's URL.
 */
export async function sha256OfUrl(url: string): Promise<string> {
	const response = await fetch(url);
	if (!response.ok || !response.body) throw new Error(`Could not download the file to hash it (HTTP ${response.status}).`);
	return await sha256Of(response.body);
}
