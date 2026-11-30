import { LOCALES } from '@paperly/i18n';
import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-url';

/** The public pages with their weight; each one has an English and a Spanish URL (`/` redirects to one of them). */
const PAGES = [
	{ path: '', changeFrequency: 'weekly', priority: 1 },
	{ path: '/terms', changeFrequency: 'yearly', priority: 0.3 },
	{ path: '/privacy', changeFrequency: 'yearly', priority: 0.3 },
] as const;

/** Every public page in every language, each linked to its other languages. */
export default function sitemap(): MetadataRoute.Sitemap {
	return PAGES.flatMap(({ path, changeFrequency, priority }) => {
		const languages = Object.fromEntries(LOCALES.map(locale => [locale, `${SITE_URL}/${locale}${path}`]));
		return LOCALES.map(locale => ({ url: `${SITE_URL}/${locale}${path}`, changeFrequency, priority, alternates: { languages } }));
	});
}
