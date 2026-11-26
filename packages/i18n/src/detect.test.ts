import { describe, expect, test } from 'bun:test';
import { matchLocale, resolveLocale } from './detect';

describe('matchLocale', () => {
	test('matches the primary subtag', () => {
		expect(matchLocale('es-PE,es;q=0.9')).toBe('es');
		expect(matchLocale('en-US')).toBe('en');
	});

	test('follows the quality order', () => {
		expect(matchLocale('en;q=0.5,es;q=0.9')).toBe('es');
		expect(matchLocale('fr-FR,fr;q=0.9,en;q=0.8,es;q=0.7')).toBe('en');
	});

	test('ignores languages with zero quality', () => {
		expect(matchLocale('es;q=0,en;q=0.1')).toBe('en');
	});

	test('falls back to English', () => {
		expect(matchLocale('fr-FR,de;q=0.9')).toBe('en');
		expect(matchLocale('')).toBe('en');
		expect(matchLocale(null)).toBe('en');
		expect(matchLocale('*')).toBe('en');
	});
});

describe('resolveLocale', () => {
	test('prefers a valid cookie over the browser', () => {
		expect(resolveLocale({ acceptLanguage: 'en-US', cookie: 'es' })).toBe('es');
	});

	test('ignores an invalid cookie', () => {
		expect(resolveLocale({ acceptLanguage: 'es-PE', cookie: 'fr' })).toBe('es');
	});
});
