import { describe, expect, test } from 'bun:test';
import { isCountryCode, onboardingAnswersSchema } from './schemas';

const valid = {
	answerLanguage: 'es',
	country: 'PE',
	documentTypes: ['papers', 'legal'],
	field: 'law',
	referralSource: null,
	useCase: 'academic_research',
};

describe('onboardingAnswersSchema', () => {
	test('accepts complete answers', () => {
		expect(onboardingAnswersSchema.safeParse(valid).success).toBe(true);
	});

	test('accepts skipped optional questions', () => {
		expect(onboardingAnswersSchema.safeParse({ ...valid, documentTypes: [], referralSource: null }).success).toBe(true);
	});

	test('removes repeated document types', () => {
		const parsed = onboardingAnswersSchema.parse({ ...valid, documentTypes: ['books', 'books', 'notes'] });
		expect(parsed.documentTypes).toEqual(['books', 'notes']);
	});

	test('rejects missing required answers', () => {
		const { useCase: _, ...withoutUseCase } = valid;
		expect(onboardingAnswersSchema.safeParse(withoutUseCase).success).toBe(false);
	});

	test('rejects values outside the options', () => {
		expect(onboardingAnswersSchema.safeParse({ ...valid, field: 'astrology' }).success).toBe(false);
		expect(onboardingAnswersSchema.safeParse({ ...valid, documentTypes: ['videos'] }).success).toBe(false);
	});
});

describe('isCountryCode', () => {
	test('accepts ISO 3166-1 alpha-2 codes', () => {
		expect(isCountryCode('PE')).toBe(true);
		expect(isCountryCode('ES')).toBe(true);
	});

	test('rejects malformed codes and regions that are not countries', () => {
		for (const code of ['pe', 'PER', 'QQ', 'ZZ', 'EU', '']) expect(isCountryCode(code)).toBe(false);
	});
});
