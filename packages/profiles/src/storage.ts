/**
 * The S3 client of the profiles package, created on first use.
 *
 * @module
 */

import { Storage, type StorageError } from '@paperly/storage';
import { failure, type ProfileFailure, type ProfileResult, success } from './errors';

let storage: Storage | undefined;

/** The shared client, or a `storage_error` if S3 is not configured. */
export function getStorage(): ProfileResult<Storage> {
	if (storage) return success(storage);
	const created = Storage.fromEnv();
	if (!created.ok) return fromStorage(created.error);
	storage = created.data;
	return success(storage);
}

/** A storage failure as a `storage_error`. */
export function fromStorage(error: StorageError): ProfileFailure {
	return failure('storage_error', error.message, error);
}
