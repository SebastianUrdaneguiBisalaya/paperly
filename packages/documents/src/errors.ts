/**
 * Error type and result helpers of the documents package.
 *
 * @module
 */

import type { BillingError } from '@paperly/billing';
import type { StorageError } from '@paperly/storage';

/**
 * Machine-readable error categories:
 *
 * - `quota_exceeded`: the plan does not allow the file's size or another document.
 * - `not_found`: the document (or the cited blocks) does not exist in the workspace.
 * - `upload_missing`: the file was not uploaded yet, or does not match the signed upload.
 * - `not_retryable`: only a `failed` document can be retried.
 * - `invalid_upload`: S3 rejected the upload request (see {@link DocumentError.issues}).
 * - `billing_error`: the plan could not be read (e.g. the account has no subscription).
 * - `storage_error`: S3 failed (configuration, credentials or network).
 * - `database_error`: the database query failed.
 * - `task_error`: a Trigger.dev call failed.
 */
export type DocumentErrorCode = 'quota_exceeded' | 'not_found' | 'upload_missing' | 'not_retryable' | 'invalid_upload' | 'billing_error' | 'storage_error' | 'database_error' | 'task_error';

/** Optional details attached to a {@link DocumentError}. */
export interface DocumentErrorOptions {
	readonly cause?: Error;
	readonly issues?: readonly string[];
}

/** The single error type returned by the documents package. */
export class DocumentError extends Error {
	override readonly name = 'DocumentError';
	/** The error category. */
	readonly code: DocumentErrorCode;
	/** Every validation problem of an `invalid_upload`; empty otherwise. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description; safe to show for every code except the `*_error` ones.
	 * @param options - The underlying error and validation issues, if any.
	 */
	constructor(code: DocumentErrorCode, message: string, options: DocumentErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** A successful operation carrying its data. */
export interface DocumentSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link DocumentError}. */
export interface DocumentFailure {
	readonly data?: undefined;
	readonly error: DocumentError;
	readonly ok: false;
}

/** The outcome of every documents operation; errors are returned, never thrown. */
export type DocumentResult<T> = DocumentSuccess<T> | DocumentFailure;

export function success<T>(data: T): DocumentSuccess<T> {
	return { data, ok: true };
}

export function failure(code: DocumentErrorCode, message: string, options?: DocumentErrorOptions): DocumentFailure {
	return { error: new DocumentError(code, message, options), ok: false };
}

/** Keeps a `quota_exceeded` from billing; any other billing failure is a `billing_error`. */
export function fromBilling(error: BillingError): DocumentFailure {
	return failure(error.code === 'quota_exceeded' ? 'quota_exceeded' : 'billing_error', error.message, { cause: error });
}

/** S3 validation failures become `invalid_upload` with their issues; anything else is a `storage_error`. */
export function fromStorage(error: StorageError): DocumentFailure {
	if (error.code === 'validation_error') return failure('invalid_upload', error.message, { cause: error, issues: error.issues });
	return failure('storage_error', error.message, { cause: error });
}

/**
 * Runs a database or Trigger.dev call, returning any thrown exception as an
 * error of the given code.
 */
export async function attempt<T>(code: 'database_error' | 'task_error', message: string, operation: () => Promise<T>): Promise<DocumentResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(code, message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) });
	}
}
