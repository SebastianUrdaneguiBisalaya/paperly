'use client';

/**
 * React bindings: the provider the root layout renders, and the hooks Client
 * Components translate with.
 *
 * @module
 */

import { type ReactNode, useState } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import { createI18n } from './instance';
import { DEFAULT_LOCALE, isLocale, type Locale } from './locales';

export { Trans, useTranslation } from 'react-i18next';

interface I18nProviderProps {
	readonly children: ReactNode;
	/** The locale the server rendered the page in. */
	readonly locale: Locale;
}

/** Gives the Client Components below an instance in `locale`. */
export function I18nProvider({ children, locale }: I18nProviderProps) {
	const [i18n] = useState(() => createI18n(locale));
	return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

/** The locale of the nearest {@link I18nProvider}. */
export function useLocale(): Locale {
	const { i18n } = useTranslation();
	return isLocale(i18n.language) ? i18n.language : DEFAULT_LOCALE;
}
