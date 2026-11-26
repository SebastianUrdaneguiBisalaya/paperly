import type { Metadata } from 'next';
import { Geist, Geist_Mono, Montserrat, Space_Grotesk } from 'next/font/google';
import '../globals.css';
import { LOCALES } from '@paperly/i18n';
import { I18nProvider } from '@paperly/i18n/react';
import { Toaster } from '@paperly/ui/components/toast';
import { TooltipProvider } from '@paperly/ui/components/tooltip';
import { cn } from '@paperly/ui/lib/utils';
import { ThemeProvider } from 'next-themes';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { getLocale, getT } from '@/lib/i18n';

const montserratHeading = Montserrat({ subsets: ['latin'], variable: '--font-heading' });

const spaceGrotesk = Space_Grotesk({ subsets: ['latin'], variable: '--font-sans' });

const geistSans = Geist({
	variable: '--font-geist-sans',
	subsets: ['latin'],
});

const geistMono = Geist_Mono({
	variable: '--font-geist-mono',
	subsets: ['latin'],
});

/** Every page is prerendered once per locale; the proxy picks which one to serve. */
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

export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
	const locale = await getLocale();
	return (
		<html lang={locale} suppressHydrationWarning className={cn('h-full', 'antialiased', geistSans.variable, geistMono.variable, 'font-sans', spaceGrotesk.variable, montserratHeading.variable)}>
			<body className='min-h-full flex flex-col'>
				<I18nProvider locale={locale}>
					<ThemeProvider attribute='class' defaultTheme='system' disableTransitionOnChange enableSystem>
						<TooltipProvider>
							<NuqsAdapter>{children}</NuqsAdapter>
						</TooltipProvider>
						<Toaster />
					</ThemeProvider>
				</I18nProvider>
			</body>
		</html>
	);
}
