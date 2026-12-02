import type { Metadata } from 'next';
import { getLocale, getT } from '@/lib/i18n';
import { SITE_URL } from '@/lib/site-url';
import { SiteFooter, SiteHeader } from './_components/landing/chrome';
import { Hero } from './_components/landing/hero';
import { WaitlistSection } from './_components/landing/waitlist-section';

const SITE_NAME = 'Paperly';
const OPEN_GRAPH_LOCALES = { en: 'en_US', es: 'es_PE' } as const;

/**
 * The page is served at `/` in the visitor's language (the proxy picks it); each language also has its own URL
 * (`/en`, `/es`), which is the canonical one, with `/` as the default for search engines.
 */
export async function generateMetadata(): Promise<Metadata> {
	const locale = await getLocale();
	const t = await getT();
	const title = t('landing.seo.title');
	const description = t('landing.seo.description');
	return {
		metadataBase: new URL(SITE_URL),
		title: { absolute: title },
		description,
		keywords: t('landing.seo.keywords').split(', '),
		applicationName: SITE_NAME,
		alternates: { canonical: `/${locale}`, languages: { en: '/en', es: '/es', 'x-default': '/' } },
		openGraph: { type: 'website', url: `/${locale}`, siteName: SITE_NAME, title, description, locale: OPEN_GRAPH_LOCALES[locale] },
		twitter: { card: 'summary', title, description },
		robots: { index: true, follow: true },
	};
}

/**
 * The public landing page, always dark: the hero with the app under it, the waitlist and the footer. It never redirects.
 */
export default async function LandingPage() {
	const locale = await getLocale();
	const t = await getT();
	// Structured data: what Paperly is.
	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'WebApplication',
		name: SITE_NAME,
		url: SITE_URL,
		description: t('landing.seo.description'),
		applicationCategory: 'ProductivityApplication',
		operatingSystem: 'Web',
		inLanguage: locale,
	};
	return (
		<div className='dark relative bg-black text-foreground [color-scheme:dark]'>
			<script
				// biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD built from our own constants.
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
				type='application/ld+json'
			/>
			<SiteHeader />
			<main>
				<Hero />
				<WaitlistSection />
			</main>
			<SiteFooter />
		</div>
	);
}
