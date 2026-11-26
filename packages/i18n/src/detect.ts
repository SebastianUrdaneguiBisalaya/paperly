/**
 * Picks the locale of a request: the saved cookie first, then the browser
 * languages of the `Accept-Language` header.
 *
 * @module
 */

import { DEFAULT_LOCALE, isLocale, type Locale } from './locales';

interface WeightedLanguage {
	readonly language: string;
	readonly quality: number;
}

/**
 * Returns the supported locale the browser prefers, matched by the primary
 * subtag (`es-PE` → `es`), or {@link DEFAULT_LOCALE}.
 *
 * @param header - The `Accept-Language` header, e.g. `es-PE,es;q=0.9,en;q=0.8`.
 */
export function matchLocale(header: string | null | undefined): Locale {
	if (!header) return DEFAULT_LOCALE;

	const languages = header
		.split(',')
		.map(parseLanguage)
		.filter(entry => entry.quality > 0)
		.sort((a, b) => b.quality - a.quality);

	for (const { language } of languages) {
		const primary = language.split('-')[0] ?? '';
		if (isLocale(primary)) return primary;
	}
	return DEFAULT_LOCALE;
}

function parseLanguage(entry: string): WeightedLanguage {
	const [tag = '', ...params] = entry.trim().split(';');
	const q = params.map(param => param.trim()).find(param => param.startsWith('q='));
	const quality = q ? Number(q.slice(2)) : 1;
	return { language: tag.trim().toLowerCase(), quality: Number.isFinite(quality) ? quality : 0 };
}

/** What {@link resolveLocale} reads from the request. */
export interface LocaleSources {
	/** The `Accept-Language` header. */
	readonly acceptLanguage?: string | null;
	/** The value of the `LOCALE_COOKIE` cookie. */
	readonly cookie?: string | null;
}

/** The saved locale when the cookie holds a valid one; otherwise the browser's. */
export function resolveLocale({ acceptLanguage, cookie }: LocaleSources): Locale {
	if (cookie && isLocale(cookie)) return cookie;
	return matchLocale(acceptLanguage);
}
