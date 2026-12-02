/**
 * Joining the waitlist: Waitlister keeps the list, and Resend sends the
 * confirmation email.
 *
 * @module
 */

import type { EmailMessage, MailingEnvironment, MailingResult, SentEmail } from '@paperly/mailing';
import { Mailer } from '@paperly/mailing';
import { CONFIRMATION_EMAILS, type ConfirmationEmail } from '../emails/confirmation';
import { failure, success, type WaitlistResult } from '../errors';
import { type Fetch, type Subscriber, signUp, waitlisterConfigSchema } from '../waitlister/client';
import type { SignUpResult } from '../waitlister/schemas';
import type { JoinWaitlistBody } from './schemas';

/** What joining needs from the outside world; fakes replace them in tests. */
export interface JoinDependencies {
	readonly send: (email: EmailMessage) => Promise<MailingResult<SentEmail>>;
	readonly signUp: (subscriber: Subscriber) => Promise<WaitlistResult<SignUpResult>>;
}

/** The variables the waitlist reads, besides the mailer's (`RESEND_API_KEY`, `MAILING_FROM`, `MAILING_REPLY_TO`). */
export interface WaitlistEnvironment extends MailingEnvironment {
	/** The Waitlister account key (`wl_acct_…`). */
	readonly WAITLISTER_API_KEY?: string;
	/** The key shown on the waitlist's Overview page. */
	readonly WAITLISTER_WAITLIST_KEY?: string;
}

/** A confirmation email ready to send. */
export interface RenderedEmail {
	readonly html?: string;
	readonly subject: string;
	readonly text: string;
}

/**
 * Adds a person to the waitlist and, the first time only, emails them. A
 * filled honeypot (`website`) succeeds without doing anything, so bots learn
 * nothing. A failed email is logged and never fails the sign-up.
 *
 * @param body - The validated form.
 * @param clientIp - The visitor's IP, or `null`.
 * @param dependencies - Waitlister and the mailer.
 */
export async function joinWaitlist(body: JoinWaitlistBody, clientIp: string | null, dependencies: JoinDependencies): Promise<WaitlistResult<null>> {
	if (body.website) return success(null);

	const signedUp = await dependencies.signUp({ clientIp, email: body.email, name: body.name });
	if (!signedUp.ok) return signedUp;
	if (!signedUp.data.is_new_sign_up) return success(null);

	const email = renderConfirmation(CONFIRMATION_EMAILS[body.locale], body.name);
	if (!email) return success(null);
	const to = { email: body.email, name: body.name };
	const sent = await dependencies.send(email.html ? { html: email.html, subject: email.subject, text: email.text, to } : { subject: email.subject, text: email.text, to });
	if (!sent.ok) console.error('[waitlist] Could not send the confirmation email:', sent.error.code, sent.error.issues);
	return success(null);
}

/**
 * Fills `{{name}}` in a confirmation email; `null` while its subject or text is empty.
 *
 * @param template - The email of the page language.
 * @param name - The person's name.
 */
export function renderConfirmation(template: ConfirmationEmail, name: string): RenderedEmail | null {
	if (!template.subject.trim() || !template.text.trim()) return null;
	const text = template.text.replaceAll('{{name}}', name);
	const html = template.html?.replaceAll('{{name}}', escapeHtml(name));
	return html ? { html, subject: template.subject, text } : { subject: template.subject, text };
}

function escapeHtml(value: string): string {
	return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

/**
 * The real dependencies, from `WAITLISTER_API_KEY`, `WAITLISTER_WAITLIST_KEY`,
 * `RESEND_API_KEY` and `MAILING_FROM` (`MAILING_REPLY_TO` is optional).
 *
 * @param env - The variables to read. Defaults to `process.env`.
 * @param fetcher - Defaults to the global `fetch`.
 * @returns The dependencies, or `invalid_configuration`.
 */
export function createJoinDependencies(env: WaitlistEnvironment = process.env, fetcher: Fetch = fetch): WaitlistResult<JoinDependencies> {
	const config = waitlisterConfigSchema.safeParse({ apiKey: env.WAITLISTER_API_KEY, waitlistKey: env.WAITLISTER_WAITLIST_KEY });
	if (!config.success) return failure('invalid_configuration', 'Set WAITLISTER_API_KEY and WAITLISTER_WAITLIST_KEY.', config.error);
	if (!env.MAILING_FROM) return failure('invalid_configuration', 'Set MAILING_FROM.');
	const mailer = Mailer.fromEnv(env);
	if (!mailer.ok) return failure('invalid_configuration', 'Set RESEND_API_KEY and MAILING_FROM.', mailer.error);
	return success({
		send: email => mailer.data.send(email),
		signUp: subscriber => signUp(config.data, subscriber, fetcher),
	});
}
