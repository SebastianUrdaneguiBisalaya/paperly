import type { Metadata } from 'next';
import { getT } from '@/lib/i18n';
import { LegalDocument } from '../_components/legal-document';

/** Date of the latest version of the terms; update it with every change of their text. */
const UPDATED_AT = '2026-11-29';

/** Sections in reading order; each one has its `title` and `body` under `legal.termsPage`. */
const SECTIONS = ['acceptance', 'service', 'account', 'content', 'ai', 'plans', 'acceptableUse', 'deletion', 'liability', 'changes'] as const;

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('legal.terms') };
}

export default async function TermsPage() {
	const t = await getT();
	const sections = SECTIONS.map(key => ({ body: t(`legal.termsPage.${key}.body`), title: t(`legal.termsPage.${key}.title`) }));
	return <LegalDocument sections={sections} title={t('legal.terms')} updatedAt={UPDATED_AT} />;
}
