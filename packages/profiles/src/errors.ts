/**
 * Error type and result helpers of the profiles package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `already_completed`: the user already completed the onboarding.
 * - `database_error`: the database query failed.
 * - `not_found`: the user has no profile yet (the onboarding is not completed).
 * - `avatar_locked`: the user signs in with Google, which owns the avatar.
 * - `upload_missing`: the avatar was not uploaded, or is not a valid avatar of the user.
 * - `storage_error`: S3 failed (configuration, credentials or network).
 * - `invalid_code`: the account deletion code is wrong, expired or out of attempts.
 * - `email_error`: the account deletion code could not be emailed.
 * - `workspace_error`: the owned workspaces could not be deleted.
 */
export type ProfileErrorCode = 'already_completed' | 'avatar_locked' | 'database_error' | 'email_error' | 'invalid_code' | 'not_found' | 'storage_error' | 'upload_missing' | 'workspace_error';

/** The single error type returned by the profiles package. */
export class ProfileError extends Error {
	override readonly name = 'ProfileError';
	/** The error category. */
	readonly code: ProfileErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description; safe to show for `already_completed`.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: ProfileErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
	}
}

/** A successful operation carrying its data. */
export interface ProfileSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link ProfileError}. */
export interface ProfileFailure {
	readonly data?: undefined;
	readonly error: ProfileError;
	readonly ok: false;
}

/** The outcome of every profiles operation; errors are returned, never thrown. */
export type ProfileResult<T> = ProfileSuccess<T> | ProfileFailure;

export function success<T>(data: T): ProfileSuccess<T> {
	return { data, ok: true };
}

export function failure(code: ProfileErrorCode, message: string, cause?: Error): ProfileFailure {
	return { error: new ProfileError(code, message, cause), ok: false };
}

/** Runs a database call, returning any thrown exception as a `database_error`. */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<ProfileResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure('database_error', message, thrown instanceof Error ? thrown : new Error(message, { cause: thrown }));
	}
}
