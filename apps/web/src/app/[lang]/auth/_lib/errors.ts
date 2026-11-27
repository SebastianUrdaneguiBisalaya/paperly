/**
 * Translated messages for the error codes returned by the Better Auth client.
 *
 * @module
 */

import type { Translation, Translator } from '@paperly/i18n';

/** The part of a Better Auth client error the forms use. */
export interface AuthClientError {
	readonly code?: string;
	readonly status?: number;
}

type AuthErrorCode = keyof Translation['auth']['errors'];

/** Every error code that has its own message; the English resource is the reference. */
const CODES: ReadonlySet<string> = new Set<AuthErrorCode>([
	'ACCOUNT_TEMPORARILY_LOCKED',
	'EMAIL_NOT_VERIFIED',
	'INVALID_CODE',
	'INVALID_EMAIL',
	'INVALID_EMAIL_OR_PASSWORD',
	'INVALID_PASSWORD',
	'INVALID_OTP',
	'INVALID_TWO_FACTOR_COOKIE',
	'OTP_EXPIRED',
	'OTP_HAS_EXPIRED',
	'PASSWORD_TOO_LONG',
	'PASSWORD_TOO_SHORT',
	'TOO_MANY_ATTEMPTS',
	'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE',
	'USER_ALREADY_EXISTS',
	'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
]);

function isAuthErrorCode(code: string): code is AuthErrorCode {
	return CODES.has(code);
}

/**
 * Returns the message to show for a failed auth request.
 *
 * @param error - The error returned by the auth client.
 * @param t - The translator of the current locale.
 */
export function authErrorMessage(error: AuthClientError, t: Translator): string {
	if (error.code && isAuthErrorCode(error.code)) return t(`auth.errors.${error.code}`);
	if (error.status === 429) return t('auth.tooManyRequests');
	return t('auth.unexpectedError');
}
