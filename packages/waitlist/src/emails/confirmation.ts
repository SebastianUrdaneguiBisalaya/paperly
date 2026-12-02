/**
 * The email sent to whoever joins the waitlist, one per page language.
 *
 * Fill `subject` and `text` (and `html` if you want a designed email). While
 * the subject or the text of a language is empty, no email is sent in that
 * language; joining the waitlist still works.
 *
 * @module
 */

import type { Locale } from '@paperly/i18n';

export interface ConfirmationEmail {
	/** Optional HTML version; `text` is always sent too. */
	readonly html?: string;
	readonly subject: string;
	/** `{{name}}` is replaced with the person's name. */
	readonly text: string;
}

export const CONFIRMATION_EMAILS: Readonly<Record<Locale, ConfirmationEmail>> = {
	en: {
		subject: '',
		text: '',
	},
	es: {
		subject: '',
		text: '',
	},
};
