/**
 * Error type and result helpers of the auth package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `unauthorized`: there is no valid session (401).
 * - `not_found`: the resource does not exist or the user is not a member (404).
 * - `forbidden`: the user is a member but their role lacks the permission (403).
 * - `database_error`: the database query failed.
 */
export type AuthErrorCode = 'unauthorized' | 'not_found' | 'forbidden' | 'database_error';

/** The single error type returned by the auth package. */
export class AuthError extends Error {
	override readonly name = 'AuthError';
	/** The error category. */
	readonly code: AuthErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: AuthErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
	}
}

/** A successful operation carrying its data. */
export interface AuthSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link AuthError}. */
export interface AuthFailure {
	readonly data?: undefined;
	readonly error: AuthError;
	readonly ok: false;
}

/** The outcome of every auth operation; errors are returned, never thrown. */
export type AuthResult<T> = AuthSuccess<T> | AuthFailure;

export function success<T>(data: T): AuthSuccess<T> {
	return { data, ok: true };
}

export function failure(code: AuthErrorCode, message: string, cause?: Error): AuthFailure {
	return { error: new AuthError(code, message, cause), ok: false };
}

/** Runs a database call, returning any thrown exception as a `database_error`. */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<AuthResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure('database_error', message, thrown instanceof Error ? thrown : new Error(message, { cause: thrown }));
	}
}
