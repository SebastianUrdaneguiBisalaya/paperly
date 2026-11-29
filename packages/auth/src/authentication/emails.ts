/**
 * Transactional emails sent by the auth flows, delivered with `@paperly/mailing`.
 *
 * @module
 */

import { Mailer, type MailingResult, type SentEmail } from '@paperly/mailing';
import { APIError } from 'better-auth/api';

/** Why a one-time code is being sent. */
export type OtpPurpose = 'email-verification' | 'sign-in' | 'forget-password' | 'change-email' | 'two-factor';

const OTP_SUBJECTS: Readonly<Record<OtpPurpose, string>> = {
	'change-email': 'Confirm your new email',
	'email-verification': 'Verify your email',
	'forget-password': 'Reset your password',
	'sign-in': 'Your sign-in code',
	'two-factor': 'Your sign-in code',
};

let mailer: MailingResult<Mailer> | undefined;

/** Creates the mailer on first use, so importing this module never fails. */
function getMailer(): MailingResult<Mailer> {
	mailer ??= Mailer.fromEnv();
	return mailer;
}

/**
 * Sends a one-time code. Throws an `APIError` when delivery fails so the auth
 * endpoint reports the failure instead of silently pretending the code was sent.
 *
 * @param email - The recipient.
 * @param otp - The one-time code.
 * @param purpose - Why the code is being sent; selects the subject.
 */
export async function sendOtpEmail(email: string, otp: string, purpose: OtpPurpose): Promise<void> {
	const result = await send(email, OTP_SUBJECTS[purpose], `Your Paperly code is ${otp}. It expires in 5 minutes.`);
	if (!result.ok) {
		console.error('[auth] Failed to send OTP email:', result.error.code, result.error.issues);
		throw new APIError('INTERNAL_SERVER_ERROR', { message: 'We could not send the verification code. Please try again.' });
	}
}

/**
 * Sends the code that confirms deleting the account.
 *
 * @param email - The account's email.
 * @param otp - The one-time code.
 */
export async function sendDeletionCodeEmail(email: string, otp: string): Promise<MailingResult<SentEmail>> {
	return await send(
		email,
		'Confirm your account deletion',
		`Your Paperly code to delete your account is ${otp}. It expires in 5 minutes. If you did not ask to delete your account, ignore this email and change your password.`
	);
}

/**
 * Sends the welcome email. Failures are logged and never block sign-up.
 *
 * @param user - The newly created user.
 */
export async function sendWelcomeEmail(user: { readonly email: string; readonly name: string }): Promise<void> {
	const result = await send(user.email, 'Welcome to Paperly', `Hi ${user.name}, welcome to Paperly!`);
	if (!result.ok) console.error('[auth] Failed to send welcome email:', result.error.code, result.error.issues);
}

async function send(to: string, subject: string, text: string): Promise<MailingResult<SentEmail>> {
	const created = getMailer();
	if (!created.ok) return created;
	return await created.data.send({ subject, text, to });
}
