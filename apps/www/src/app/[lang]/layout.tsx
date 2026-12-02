import type { Metadata } from 'next';
import { Geist_Mono, Montserrat, Space_Grotesk } from 'next/font/google';
import '../globals.css';
import { LOCALES } from '@paperly/i18n';
import { I18nProvider } from '@paperly/i18n/react';
import { cn } from '@paperly/ui/lib/utils';
import { getLocale, getT } from '@/lib/i18n';

const montserratHeading = Montserrat({ subsets: ['latin'], variable: '--font-heading' });

const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-sans' });

/** The ASCII mark of the waitlist is drawn in this font. */
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });

/** Every page is prerendered once per locale. */
export function generateStaticParams() {
	return LOCALES.map(locale => ({ lang: locale }));
}

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return {
		title: { default: 'Paperly', template: '%s · Paperly' },
		description: t('metadata.description'),
	};
}

/** The public site is always dark. */
export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
	const locale = await getLocale();
	return (
		<html lang={locale} className={cn('dark h-full antialiased [color-scheme:dark] motion-safe:scroll-smooth', 'font-sans', spaceGrotesk.variable, montserratHeading.variable, geistMono.variable)}>
			<body className='min-h-full flex flex-col'>
				<I18nProvider locale={locale}>{children}</I18nProvider>
			</body>
		</html>
	);
}
