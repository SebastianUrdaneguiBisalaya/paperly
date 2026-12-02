'use client';

import { LOCALES, type Locale, serializeLocaleCookie } from '@paperly/i18n';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { cn } from '@paperly/ui/lib/utils';

/**
 * English or Spanish: opens the landing page at `/en` or `/es`, and saves the choice in the cookie the proxy reads, so
 * `/` and the rest of the app follow it too.
 */
export function LanguageSwitch() {
	const { t } = useTranslation();
	const current = useLocale();

	const change = (locale: Locale) => {
		if (locale === current) return;
		document.cookie = serializeLocaleCookie(locale);
		// Every page is prerendered per locale, so it loads again rather than re-rendering.
		window.location.assign(`/${locale}`);
	};

	return (
		<div aria-label={t('landing.footer.language')} className='flex items-center gap-1' role='group'>
			{LOCALES.map((locale, index) => (
				<span className='flex items-center gap-1' key={locale}>
					{index > 0 ? <span aria-hidden>/</span> : null}
					<button
						aria-pressed={locale === current}
						className={cn('rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-white/60', locale === current && 'text-foreground')}
						lang={locale}
						onClick={() => change(locale)}
						type='button'
					>
						{t(`app.languages.${locale}`)}
					</button>
				</span>
			))}
		</div>
	);
}
