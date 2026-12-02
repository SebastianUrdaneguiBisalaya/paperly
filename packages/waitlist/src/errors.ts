/**
 * Error type and result helpers of the waitlist package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `invalid_configuration`: the Waitlister or Resend variables are missing or invalid.
 * - `rate_limited`: Waitlister refused the request because of its rate limit.
 * - `rejected`: Waitlister refused the email (e.g. undeliverable); safe to show.
 * - `waitlister_error`: Waitlister failed or answered something unexpected.
 */
export type WaitlistErrorCode = 'invalid_configuration' | 'rate_limited' | 'rejected' | 'waitlister_error';

/** The single error type returned by the waitlist package. */
export class WaitlistError extends Error {
	override readonly name = 'WaitlistError';
	/** The error category. */
	readonly code: WaitlistErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: WaitlistErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
	}
}

/** A successful operation carrying its data. */
export interface WaitlistSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link WaitlistError}. */
export interface WaitlistFailure {
	readonly data?: undefined;
	readonly error: WaitlistError;
	readonly ok: false;
}

/** The outcome of every waitlist operation; errors are returned, never thrown. */
export type WaitlistResult<T> = WaitlistSuccess<T> | WaitlistFailure;

export function success<T>(data: T): WaitlistSuccess<T> {
	return { data, ok: true };
}

export function failure(code: WaitlistErrorCode, message: string, cause?: Error): WaitlistFailure {
	return { error: new WaitlistError(code, message, cause), ok: false };
}
