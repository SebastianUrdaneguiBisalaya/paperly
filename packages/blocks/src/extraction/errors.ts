/**
 * Error type and result helpers of the extraction contract.
 *
 * @module
 */

import type { ExtractionFailure, ExtractionSuccess } from './types';

/**
 * Machine-readable error categories shared by every extractor:
 *
 * - `validation_error`: the source or the options are invalid.
 * - `unsupported_format`: the extractor does not handle this content type.
 * - `invalid_document`: the file is not a valid document of its format.
 * - `malformed_document`: the file has the right format, but its structure is corrupt.
 * - `password_required`: the document is encrypted and no password was given.
 * - `incorrect_password`: the given password is wrong.
 * - `network_error`: downloading the document from its URL failed.
 * - `aborted`: the extraction was cancelled.
 * - `callback_error`: the `onUnit` callback threw.
 * - `unknown_error`: any other failure.
 */
export type ExtractionErrorCode =
	| 'validation_error'
	| 'unsupported_format'
	| 'invalid_document'
	| 'malformed_document'
	| 'password_required'
	| 'incorrect_password'
	| 'network_error'
	| 'aborted'
	| 'callback_error'
	| 'unknown_error';

/** Optional details attached to an {@link ExtractionError}. */
export interface ExtractionErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
}

/**
 * The single error type returned by every {@link DocumentExtractor}.
 *
 * @example
 * ```ts
 * const result = await extractor.extract({ data }, onUnit);
 * if (!result.ok && result.error.code === 'password_required') markAsProtected(documentId);
 * ```
 */
export class ExtractionError extends Error {
	override readonly name = 'ExtractionError';
	/** The error category. */
	readonly code: ExtractionErrorCode;
	/** Every validation problem found. Empty for non-validation errors. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: ExtractionErrorCode, message: string, options: ExtractionErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** Wraps a value in a successful result. */
export function extractionSuccess<T>(data: T): ExtractionSuccess<T> {
	return { data, ok: true };
}

/** Wraps an error in a failed result. */
export function extractionFailure(error: ExtractionError): ExtractionFailure {
	return { error, ok: false };
}
