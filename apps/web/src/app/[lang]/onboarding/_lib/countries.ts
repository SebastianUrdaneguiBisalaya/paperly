/**
 * Countries offered by the onboarding: the codes with a flag in
 * `country-flag-icons`, named in the interface language and sorted by name.
 *
 * @module
 */

import type { Locale } from '@paperly/i18n';
import { isCountryCode } from '@paperly/profiles/onboarding';
import { countries } from 'country-flag-icons';

export interface Country {
	/** ISO 3166-1 alpha-2 code, e.g. `PE`. */
	readonly code: string;
	/** Name in the interface language, e.g. `Perú` or `Peru`. */
	readonly name: string;
}

const cache = new Map<Locale, readonly Country[]>();

/** Skips subdivision flags (`GB-SCT`) and codes that are not countries. Computed once per locale. */
export function getCountries(locale: Locale): readonly Country[] {
	const cached = cache.get(locale);
	if (cached) return cached;

	const names = new Intl.DisplayNames(locale, { fallback: 'none', type: 'region' });
	const list = countries
		.filter(isCountryCode)
		.flatMap(code => {
			const name = names.of(code);
			return name ? [{ code, name }] : [];
		})
		.sort((a, b) => a.name.localeCompare(b.name, locale));
	cache.set(locale, list);
	return list;
}
