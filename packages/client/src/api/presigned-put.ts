/**
 * Uploads to a presigned S3 PUT with `@upflowi/core` over XHR: one queue for
 * every upload of the browser (concurrency, retries, progress, cancel).
 *
 * @module
 */

import { createUploader, type Upload, type Uploader, type UploadTransport } from '@upflowi/core';
import { createXhrTransport } from '@upflowi/transport-xhr';
import { ClientError } from './errors';

/** Files transferred at once. */
const CONCURRENCY = 3;

/** Attempts per file, including the first one; 5xx, 429 and network errors are retried. */
const MAX_ATTEMPTS = 3;

let uploader: Uploader | undefined;
let transport: UploadTransport | undefined;

/** The uploader and its XHR transport, created on the first upload (XHR exists only in the browser). */
function getUploader(): { readonly transport: UploadTransport; readonly uploader: Uploader } {
	transport ??= createXhrTransport();
	if (!uploader) {
		uploader = createUploader({ concurrency: CONCURRENCY, retry: { maxAttempts: MAX_ATTEMPTS } });
		uploader.start();
	}
	return { transport, uploader };
}

/**
 * A transport that adds `headers` to every request. `@upflowi/core` sends a
 * single-request upload without headers, and the presigned PUT signs its
 * `Content-Type`.
 */
export function withHeaders(base: UploadTransport, headers: Readonly<Record<string, string>>): UploadTransport {
	return { send: request => base.send({ ...request, headers: { ...request.headers, ...headers } }) };
}

/** A presigned PUT: its URL and the headers it was signed with. */
export interface PresignedPut {
	readonly headers: Readonly<Record<string, string>>;
	readonly url: string;
}

/**
 * Queues `file` for its presigned PUT; listen to the returned upload's
 * `progress`, `completed` and `failed` events.
 *
 * @param id - Identifies the file in the queue.
 */
export function queuePresignedPut(id: string, put: PresignedPut, file: File): Upload {
	const { transport: base, uploader: queue } = getUploader();
	return queue.add({ options: { transport: withHeaders(base, put.headers), url: put.url }, source: { fileId: id, read: async () => file, size: file.size } });
}

/**
 * PUTs `file` to its presigned URL and resolves when it is stored.
 *
 * @param onProgress - Called with the percent sent, 0 to 100.
 * @throws A `network_error` `ClientError` when every attempt fails.
 */
export function putPresigned(put: PresignedPut, file: File, onProgress: (percent: number) => void): Promise<void> {
	return new Promise((resolve, reject) => {
		const upload = queuePresignedPut(crypto.randomUUID(), put, file);
		upload.on('progress', progress => onProgress(Math.round(progress.percent)));
		upload.on('completed', () => resolve());
		upload.on('failed', event => reject(new ClientError('network_error', 'The file could not be uploaded.', [], { cause: event.error })));
	});
}
