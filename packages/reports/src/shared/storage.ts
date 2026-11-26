/**
 * The S3 storage of the reports package, created on first use.
 *
 * @module
 */

import { Storage } from '@paperly/storage';
import { fromStorage, type ReportsResult, success } from '../errors';

let storage: Storage | undefined;

/** The storage from the environment, or a `storage_error` when it is not configured. */
export function getStorage(): ReportsResult<Storage> {
	if (!storage) {
		const created = Storage.fromEnv();
		if (!created.ok) return fromStorage(created.error);
		storage = created.data;
	}
	return success(storage);
}
