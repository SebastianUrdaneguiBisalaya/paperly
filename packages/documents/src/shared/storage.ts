/**
 * The S3 service of the package, created on first use.
 *
 * @module
 */

import { Storage } from '@paperly/storage';
import { type DocumentResult, fromStorage, success } from '../errors';

let storage: Storage | undefined;

/** The S3 service, from `AWS_*` environment variables; an invalid configuration is a `storage_error`. */
export function getStorage(): DocumentResult<Storage> {
	if (storage) return success(storage);
	const created = Storage.fromEnv();
	if (!created.ok) return fromStorage(created.error);
	storage = created.data;
	return success(storage);
}
