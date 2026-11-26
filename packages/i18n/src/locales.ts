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

/** The `Set-Cookie`-style string that saves `locale` from the browser (`document.cookie`). */
export function serializeLocaleCookie(locale: Locale): string {
	const { maxAge, path, sameSite } = LOCALE_COOKIE_OPTIONS;
	return `${LOCALE_COOKIE}=${locale}; Path=${path}; Max-Age=${maxAge}; SameSite=${sameSite}`;
}
