import type { Metadata } from 'next';
import { getLocale, getT } from '@/lib/i18n';
import { LegalDocument } from '../_components/legal-document';
import { formatLegalEmails } from '../_lib/contact';

/** Date of the latest version of the policy; update it with every change of its text. */
const UPDATED_AT = '2026-11-29';

/** Sections in reading order; each one has its `title` and `body` under `legal.privacyPage`. */
const SECTIONS = [
	'controller',
	'legalFramework',
	'collected',
	'sensitive',
	'purposes',
	'legalBasis',
	'confidentiality',
	'ai',
	'processors',
	'transfers',
	'retention',
	'security',
	'incidents',
	'rights',
	'exercise',
	'automated',
	'minors',
	'cookies',
	'changes',
	'contact',
] as const;

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('legal.privacy') };
}

export default async function PrivacyPage() {
	const [t, locale] = await Promise.all([getT(), getLocale()]);
	const emails = formatLegalEmails(locale);
	const sections = SECTIONS.map(key => ({ body: t(`legal.privacyPage.${key}.body`, { emails }), title: t(`legal.privacyPage.${key}.title`) }));
	return <LegalDocument sections={sections} title={t('legal.privacy')} updatedAt={UPDATED_AT} />;
}
