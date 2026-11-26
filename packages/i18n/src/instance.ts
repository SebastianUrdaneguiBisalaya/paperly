/**
 * i18next instances, with every translation bundled (no backend to load).
 * Server Components use {@link getTranslator}; Client Components get an
 * instance from `I18nProvider` (`@paperly/i18n/react`).
 *
 * @module
 */

import { createInstance, type i18n, type Resource, type TFunction } from 'i18next';
import { DEFAULT_LOCALE, LOCALES, type Locale } from './locales';
import { en } from './resources/en';
import { es } from './resources/es';
import './types';

const RESOURCES = { en: { translation: en }, es: { translation: es } } satisfies Record<Locale, Resource[string]>;

/** The `t` function, typed by the English resource. */
export type Translator = TFunction<'translation'>;

/**
 * Creates an initialized instance for `locale`. Initialization is synchronous
 * because the resources are inline.
 */
export function createI18n(locale: Locale): i18n {
	const instance = createInstance();
	void instance.init({
		fallbackLng: DEFAULT_LOCALE,
		initAsync: false,
		// React already escapes what it renders.
		interpolation: { escapeValue: false },
		lng: locale,
		resources: RESOURCES,
		supportedLngs: LOCALES,
	});
	return instance;
}

/** One read-only instance per locale, shared by every server render. */
const instances = new Map<Locale, i18n>();

/** The `t` function of `locale`, for Server Components and server code. */
export function getTranslator(locale: Locale): Translator {
	let instance = instances.get(locale);
	if (!instance) {
		instance = createI18n(locale);
		instances.set(locale, instance);
	}
	return instance.getFixedT(locale);
}
