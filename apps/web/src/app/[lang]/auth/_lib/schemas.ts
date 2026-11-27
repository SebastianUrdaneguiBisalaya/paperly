/**
 * Zod schemas of the authentication forms. Messages are shown to the user, so
 * every schema is built with the translator of the current locale.
 *
 * @module
 */

import type { Translator } from '@paperly/i18n';
import { z } from 'zod';

/** Length of every emailed code (Better Auth default). */
export const OTP_LENGTH = 6;

/** Better Auth defaults: 8 to 128 characters. */
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;
const NAME_MAX = 100;

function fields(t: Translator) {
	return {
		email: z.email({ error: t('auth.validation.email') }),
		newPassword: z
			.string()
			.min(PASSWORD_MIN, { error: t('auth.validation.minLength', { count: PASSWORD_MIN }) })
			.max(PASSWORD_MAX, { error: t('auth.validation.maxLength', { count: PASSWORD_MAX }) }),
		otp: z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), { error: t('auth.validation.otp', { count: OTP_LENGTH }) }),
		passwordsMatch: { error: t('auth.validation.passwordsMismatch'), path: ['confirmPassword'] },
	};
}

export function signInSchema(t: Translator) {
	return z.object({
		email: fields(t).email,
		password: z.string().min(1, { error: t('auth.validation.password') }),
	});
}

export function signUpSchema(t: Translator) {
	const { email, newPassword, passwordsMatch } = fields(t);
	return z
		.object({
			confirmPassword: z.string(),
			email,
			name: z
				.string()
				.trim()
				.min(1, { error: t('auth.validation.name') })
				.max(NAME_MAX, { error: t('auth.validation.maxLength', { count: NAME_MAX }) }),
			password: newPassword,
		})
		.refine(values => values.password === values.confirmPassword, passwordsMatch);
}

export function forgotPasswordSchema(t: Translator) {
	return z.object({ email: fields(t).email });
}

export function otpSchema(t: Translator) {
	return z.object({ otp: fields(t).otp });
}

export function resetPasswordSchema(t: Translator) {
	const { newPassword, otp, passwordsMatch } = fields(t);
	return z
		.object({
			confirmPassword: z.string(),
			otp,
			password: newPassword,
		})
		.refine(values => values.password === values.confirmPassword, passwordsMatch);
}

/** The name of the account settings, with the same rules as the sign-up. */
export function accountNameSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('auth.validation.name') })
			.max(NAME_MAX, { error: t('auth.validation.maxLength', { count: NAME_MAX }) }),
	});
}

/** Changing the password from the account settings. */
export function changePasswordSchema(t: Translator) {
	const { newPassword, passwordsMatch } = fields(t);
	return z
		.object({
			confirmPassword: z.string(),
			currentPassword: z.string().min(1, { error: t('auth.validation.password') }),
			password: newPassword,
		})
		.refine(values => values.password === values.confirmPassword, passwordsMatch);
}
