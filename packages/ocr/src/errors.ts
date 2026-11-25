/**
 * Error type and result helpers of the OCR package.
 *
 * @module
 */

import type { LanguageModelUsage } from 'ai';

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the input is invalid (e.g. not an `https` URL).
 * - `invalid_output`: the model answered, but its output failed validation.
 * - `provider_error`: the model call itself failed (network, API, rate limit).
 */
export type OcrErrorCode = 'validation_error' | 'invalid_output' | 'provider_error';

/** Optional details attached to an {@link OcrError}. */
export interface OcrErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
	/** Tokens spent by a call that answered but failed validation; record them too. */
	readonly usage?: LanguageModelUsage | null;
}

/** The single error type returned by the OCR package. */
export class OcrError extends Error {
	override readonly name = 'OcrError';
	/** The error category. */
	readonly code: OcrErrorCode;
	/** Every validation problem found. Empty for other errors. */
	readonly issues: readonly string[];
	/** Tokens spent before the failure, or `null` when unknown or none. */
	readonly usage: LanguageModelUsage | null;

	constructor(code: OcrErrorCode, message: string, options: OcrErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
		this.usage = options.usage ?? null;
	}
}

/** A successful operation carrying its data. */
export interface OcrSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link OcrError}. */
export interface OcrFailure {
	readonly data?: undefined;
	readonly error: OcrError;
	readonly ok: false;
}

/** The outcome of every OCR operation; errors are returned, never thrown. */
export type OcrResult<T> = OcrSuccess<T> | OcrFailure;

export function success<T>(data: T): OcrSuccess<T> {
	return { data, ok: true };
}

export function failure(code: OcrErrorCode, message: string, options?: OcrErrorOptions): OcrFailure {
	return { error: new OcrError(code, message, options), ok: false };
}
