/**
 * Services shared by the route logic, created on first use. Server only.
 *
 * @module
 */

import { Storage } from '@paperly/storage';
import { fromStorageError, INTERNAL_MESSAGE } from '../envelope/convert';
import { type ApiResponse, apiFailure, apiSuccess } from '../envelope/envelope';

/**
 * Runs a database or Trigger.dev call, returning any thrown exception as a
 * logged `internal_error` without details.
 *
 * @param message - What failed, for the log.
 * @param operation - The call.
 */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<ApiResponse<T>> {
	try {
		return apiSuccess(await operation());
	} catch (thrown) {
		console.error(`[api] ${message}`, thrown);
		return apiFailure('internal_error', INTERNAL_MESSAGE);
	}
}

let storage: Storage | undefined;

/** The S3 service, from `AWS_*` environment variables; an invalid configuration is an `internal_error`. */
export function getStorage(): ApiResponse<Storage> {
	if (storage) return apiSuccess(storage);
	const created = Storage.fromEnv();
	if (!created.ok) {
		console.error('[api] Invalid storage configuration:', created.error.issues);
		return fromStorageError(created.error);
	}
	storage = created.data;
	return apiSuccess(storage);
}
