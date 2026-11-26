/**
 * Countries offered by the onboarding: the codes with a flag in
 * `country-flag-icons`, named in Spanish and sorted by name.
 *
 * @module
 */

import { isCountryCode } from '@paperly/profiles/onboarding';
import { countries } from 'country-flag-icons';

export interface Country {
	/** ISO 3166-1 alpha-2 code, e.g. `PE`. */
	readonly code: string;
	/** Spanish name, e.g. `Perú`. */
	readonly name: string;
}

const names = new Intl.DisplayNames('es', { fallback: 'none', type: 'region' });

/** Skips subdivision flags (`GB-SCT`) and codes that are not countries. */
export const COUNTRIES: readonly Country[] = countries
	.filter(isCountryCode)
	.flatMap(code => {
		const name = names.of(code);
		return name ? [{ code, name }] : [];
	})
	.sort((a, b) => a.name.localeCompare(b.name, 'es'));
