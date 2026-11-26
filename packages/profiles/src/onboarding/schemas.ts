/**
 * Onboarding options and the Zod schema of the answers. Client-safe (no
 * database import): the web app imports it from `@paperly/profiles/onboarding`.
 *
 * The values match the enums of `user_profiles` in `@paperly/database`; the
 * repository insert fails to typecheck if they drift apart.
 *
 * @module
 */

import { z } from 'zod';

export const USE_CASES = ['study', 'academic_research', 'professional', 'personal'] as const;
export const FIELDS = ['law', 'health', 'engineering', 'business', 'social_sciences', 'humanities', 'other'] as const;
export const ANSWER_LANGUAGES = ['es', 'en', 'document'] as const;
export const DOCUMENT_TYPES = ['papers', 'books', 'legal', 'reports', 'notes'] as const;
export const REFERRAL_SOURCES = ['search_engine', 'social_media', 'friend_or_colleague', 'university_or_work', 'other'] as const;

/** Region codes that are not countries (`ZZ` unknown region, `EU` European Union). */
const NOT_COUNTRIES: ReadonlySet<string> = new Set(['EU', 'ZZ']);
const regionNames = new Intl.DisplayNames('en', { fallback: 'none', type: 'region' });

/** Whether `code` is an ISO 3166-1 alpha-2 country or territory code. */
export function isCountryCode(code: string): boolean {
	return /^[A-Z]{2}$/.test(code) && !NOT_COUNTRIES.has(code) && regionNames.of(code) !== undefined;
}

/** The onboarding answers, as sent by `POST /api/onboarding`. */
export const onboardingAnswersSchema = z.object({
	answerLanguage: z.enum(ANSWER_LANGUAGES),
	country: z.string().refine(isCountryCode, { error: 'Invalid country code.' }),
	documentTypes: z
		.array(z.enum(DOCUMENT_TYPES))
		.max(DOCUMENT_TYPES.length)
		.transform(types => [...new Set(types)]),
	field: z.enum(FIELDS),
	referralSource: z.enum(REFERRAL_SOURCES).nullable(),
	useCase: z.enum(USE_CASES),
});

/** Validated onboarding answers. */
export type OnboardingAnswers = z.output<typeof onboardingAnswersSchema>;

export type UseCase = (typeof USE_CASES)[number];
export type Field = (typeof FIELDS)[number];
export type AnswerLanguage = (typeof ANSWER_LANGUAGES)[number];
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export type ReferralSource = (typeof REFERRAL_SOURCES)[number];
