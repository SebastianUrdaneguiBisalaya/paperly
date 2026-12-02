import type { Locale } from '@paperly/i18n';

/** Where users write about the legal texts, their personal data and complaints. */
const LEGAL_EMAILS = ['sebasurdanegui@gmail.com', 'sebasub147@gmail.com'] as const;

/** The contact emails as one phrase of `locale`, e.g. `a or b`, for the `{{emails}}` of the legal texts. */
export function formatLegalEmails(locale: Locale): string {
	return new Intl.ListFormat(locale, { type: 'disjunction' }).format(LEGAL_EMAILS);
}
