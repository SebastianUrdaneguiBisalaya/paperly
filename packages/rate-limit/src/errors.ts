/**
 * Error type and result helpers of the rate limit package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `invalid_configuration`: the Upstash environment variables are missing or invalid.
 * - `validation_error`: the identifier is empty.
 * - `rate_limited`: the identifier is over the limit; retry after `retryAfterSeconds`.
 * - `unavailable`: Redis could not be reached; the caller decides whether to let the request through.
 */
export type RateLimitErrorCode = 'invalid_configuration' | 'validation_error' | 'rate_limited' | 'unavailable';

/** Optional details attached to a {@link RateLimitError}. */
export interface RateLimitErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Seconds until the next request is allowed, for `rate_limited`. */
	readonly retryAfterSeconds?: number;
}

/** The single error type produced by the rate limit package. */
export class RateLimitError extends Error {
	override readonly name = 'RateLimitError';
	/** The error category. */
	readonly code: RateLimitErrorCode;
	/** Seconds until the next request is allowed, or `null` when the code is not `rate_limited`. */
	readonly retryAfterSeconds: number | null;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: RateLimitErrorCode, message: string, options: RateLimitErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.retryAfterSeconds = options.retryAfterSeconds ?? null;
	}
}

/** A successful {@link RateLimitResult}. */
export interface RateLimitSuccess<T> {
	readonly data: T;
	readonly ok: true;
}

/** A failed {@link RateLimitResult}. */
export interface RateLimitFailure {
	readonly error: RateLimitError;
	readonly ok: false;
}

/** The result of every public function of the package. */
export type RateLimitResult<T> = RateLimitSuccess<T> | RateLimitFailure;

/** Wraps a value in a successful {@link RateLimitResult}. */
export function success<T>(data: T): RateLimitSuccess<T> {
	return { data, ok: true };
}

/** Wraps an error in a failed {@link RateLimitResult}. */
export function failure(code: RateLimitErrorCode, message: string, options?: RateLimitErrorOptions): RateLimitFailure {
	return { error: new RateLimitError(code, message, options), ok: false };
}
