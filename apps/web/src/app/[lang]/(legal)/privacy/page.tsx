import type { Metadata } from 'next';
import { getT } from '@/lib/i18n';
import { LegalDocument } from '../_components/legal-document';

/** Date of the latest version of the policy; update it with every change of its text. */
const UPDATED_AT = '2026-11-29';

/** Sections in reading order; each one has its `title` and `body` under `legal.privacyPage`. */
const SECTIONS = ['scope', 'collected', 'use', 'ai', 'processors', 'retention', 'security', 'cookies', 'rights', 'changes'] as const;

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('legal.privacy') };
}

export default async function PrivacyPage() {
	const t = await getT();
	const sections = SECTIONS.map(key => ({ body: t(`legal.privacyPage.${key}.body`), title: t(`legal.privacyPage.${key}.title`) }));
	return <LegalDocument sections={sections} title={t('legal.privacy')} updatedAt={UPDATED_AT} />;
}
