import { getTranslator, isLocale, type Locale, type Translator } from '@paperly/i18n';
import { notFound } from 'next/navigation';
import { lang } from 'next/root-params';

/** The locale of the current route (`app/[lang]`); an unsupported one is a 404. */
export async function getLocale(): Promise<Locale> {
	const value = await lang();
	if (!isLocale(value)) notFound();
	return value;
}

/** The `t` function of the current route, for Server Components. */
export async function getT(): Promise<Translator> {
	return getTranslator(await getLocale());
}
