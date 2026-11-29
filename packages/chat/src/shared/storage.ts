/**
 * The storage of the chat package: the images selected in the viewer.
 *
 * @module
 */

import { Storage } from '@paperly/storage';
import { type ChatResult, fromStorage, success } from '../errors';

let storage: Storage | undefined;

/** The S3 storage, created from the environment on first use. */
export function getStorage(): ChatResult<Storage> {
	if (!storage) {
		const created = Storage.fromEnv();
		if (!created.ok) return fromStorage(created.error);
		storage = created.data;
	}
	return success(storage);
}
