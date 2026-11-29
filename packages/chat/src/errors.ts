/**
 * Error type and result helpers of the chat package.
 *
 * @module
 */

import type { BillingError } from '@paperly/billing';
import type { DocumentError } from '@paperly/documents';
import type { StorageError } from '@paperly/storage';

/**
 * Machine-readable error categories:
 *
 * - `not_found`: the conversation, or a selected document, does not exist in the workspace.
 * - `conflict`: an answer is already being generated, there is no question waiting for one, or none of the selected documents is processed yet.
 * - `quota_exceeded`: the user has no credits left this period.
 * - `billing_error`: the plan could not be read (e.g. the account has no subscription).
 * - `ai_error`: the model or the retrieval could not be prepared.
 * - `database_error`: the database query failed.
 * - `storage_error`: an uploaded image could not be signed or read.
 */
export type ChatErrorCode = 'not_found' | 'conflict' | 'quota_exceeded' | 'billing_error' | 'ai_error' | 'database_error' | 'storage_error';

/** The single error type returned by the chat package. */
export class ChatError extends Error {
	override readonly name = 'ChatError';
	/** The error category. */
	readonly code: ChatErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description; safe to show for `not_found` and `quota_exceeded`.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: ChatErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
	}
}

/** A successful operation carrying its data. */
export interface ChatSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link ChatError}. */
export interface ChatFailure {
	readonly data?: undefined;
	readonly error: ChatError;
	readonly ok: false;
}

/** The outcome of every chat operation; errors are returned, never thrown. */
export type ChatResult<T> = ChatSuccess<T> | ChatFailure;

export function success<T>(data: T): ChatSuccess<T> {
	return { data, ok: true };
}

export function failure(code: ChatErrorCode, message: string, cause?: Error): ChatFailure {
	return { error: new ChatError(code, message, cause), ok: false };
}

/** Keeps a `quota_exceeded` from billing; any other billing failure is a `billing_error`. */
/** Turns a {@link StorageError} into a `storage_error`. */
export function fromStorage(error: StorageError): ChatFailure {
	return failure('storage_error', error.message, error);
}

/** Keeps a `not_found` document; any other documents failure is a `database_error`. */
export function fromDocuments(error: DocumentError): ChatFailure {
	return failure(error.code === 'not_found' ? 'not_found' : 'database_error', error.message, error);
}

export function fromBilling(error: BillingError): ChatFailure {
	return failure(error.code === 'quota_exceeded' ? 'quota_exceeded' : 'billing_error', error.message, error);
}

/** Runs a database call, returning any thrown exception as a `database_error`. */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<ChatResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure('database_error', message, thrown instanceof Error ? thrown : new Error(message, { cause: thrown }));
	}
}
