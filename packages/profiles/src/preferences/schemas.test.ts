import { describe, expect, test } from 'bun:test';
import { preferencesSchema } from './schemas';

describe('preferencesSchema', () => {
	test('accepts both fields', () => {
		expect(preferencesSchema.safeParse({ answerLanguage: 'es', locale: 'en' }).success).toBe(true);
	});

	test('accepts only one of them', () => {
		expect(preferencesSchema.parse({ answerLanguage: 'en' })).toEqual({ answerLanguage: 'en' });
		expect(preferencesSchema.parse({ locale: 'es' })).toEqual({ locale: 'es' });
	});

	test('rejects an empty update', () => {
		expect(preferencesSchema.safeParse({}).success).toBe(false);
	});

	test('rejects unsupported languages', () => {
		expect(preferencesSchema.safeParse({ locale: 'fr' }).success).toBe(false);
		expect(preferencesSchema.safeParse({ answerLanguage: 'xx' }).success).toBe(false);
	});

	test('drops fields that are not preferences', () => {
		expect(preferencesSchema.parse({ locale: 'es', userId: 'someone-else' })).toEqual({ locale: 'es' });
	});
});
