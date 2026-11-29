import type { Metadata } from 'next';
import { getLocale, getT } from '@/lib/i18n';
import { LegalDocument } from '../_components/legal-document';
import { formatLegalEmails } from '../_lib/contact';

/** Date of the latest version of the terms; update it with every change of their text. */
const UPDATED_AT = '2026-11-29';

/** Sections in reading order; each one has its `title` and `body` under `legal.termsPage`. */
const SECTIONS = [
	'identification',
	'definitions',
	'service',
	'eligibility',
	'accountSecurity',
	'confidentiality',
	'ownership',
	'intellectualProperty',
	'ai',
	'acceptableUse',
	'plans',
	'payments',
	'availability',
	'suspension',
	'deletion',
	'warranties',
	'liability',
	'indemnity',
	'consumer',
	'changes',
	'general',
	'law',
	'contact',
] as const;

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('legal.terms') };
}

export default async function TermsPage() {
	const [t, locale] = await Promise.all([getT(), getLocale()]);
	const emails = formatLegalEmails(locale);
	const sections = SECTIONS.map(key => ({ body: t(`legal.termsPage.${key}.body`, { emails }), title: t(`legal.termsPage.${key}.title`) }));
	return <LegalDocument sections={sections} title={t('legal.terms')} updatedAt={UPDATED_AT} />;
}
