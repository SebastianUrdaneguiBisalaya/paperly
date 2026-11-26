/**
 * The interface languages Paperly supports and where the chosen one is kept.
 *
 * @module
 */

import { z } from 'zod';

export const LOCALES = ['en', 'es'] as const;

/** An interface language. */
export type Locale = (typeof LOCALES)[number];

/** Used when the browser asks for no supported language. */
export const DEFAULT_LOCALE: Locale = 'en';

export const localeSchema = z.enum(LOCALES);

/** Whether `value` is a supported locale. */
export function isLocale(value: string): value is Locale {
	return localeSchema.safeParse(value).success;
}

/** Cookie that remembers the user's locale, read by the Next.js proxy. */
export const LOCALE_COOKIE = 'paperly-locale';

/** Options of {@link LOCALE_COOKIE}: one year, every path. */
export const LOCALE_COOKIE_OPTIONS = { maxAge: 60 * 60 * 24 * 365, path: '/', sameSite: 'lax' } as const;
