/**
 * Error type and result helpers of the AI package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `unknown_model`: the id is not an active model with a price.
 * - `unsupported_capability`: the model exists but cannot do what was asked.
 * - `invalid_usage`: token counts are negative or not integers.
 * - `invalid_configuration`: a provider API key is missing.
 * - `database_error`: the catalog could not be read.
 */
export type AiErrorCode = 'unknown_model' | 'unsupported_capability' | 'invalid_usage' | 'invalid_configuration' | 'database_error';

/** The single error type returned by the AI package. */
export class AiError extends Error {
	override readonly name = 'AiError';
	/** The error category. */
	readonly code: AiErrorCode;

	constructor(code: AiErrorCode, message: string) {
		super(message);
		this.code = code;
	}
}

/** A successful operation carrying its data. */
export interface AiSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link AiError}. */
export interface AiFailure {
	readonly data?: undefined;
	readonly error: AiError;
	readonly ok: false;
}

/** The outcome of every AI package operation; errors are returned, never thrown. */
export type AiResult<T> = AiSuccess<T> | AiFailure;

export function success<T>(data: T): AiSuccess<T> {
	return { data, ok: true };
}

export function failure(code: AiErrorCode, message: string): AiFailure {
	return { error: new AiError(code, message), ok: false };
}
