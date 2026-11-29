/**
 * User profiles: the onboarding answers and the product tour. One row per user, inserted when the
 * onboarding is completed, so a user without a row has not completed it.
 *
 * The enum values match the onboarding options of `@paperly/profiles`.
 *
 * @module
 */

import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { createdAt, updatedAt } from './columns';

/** What the user will use Paperly for. */
export const profileUseCase = pgEnum('profile_use_case', ['study', 'academic_research', 'professional', 'personal']);

/** The user's field of work or study. */
export const profileField = pgEnum('profile_field', ['law', 'health', 'engineering', 'business', 'social_sciences', 'humanities', 'other']);

/** Language of the answers; `document` answers in the language of the cited document. */
export const profileAnswerLanguage = pgEnum('profile_answer_language', ['es', 'en', 'document']);

/** Interface language; matches `LOCALES` of `@paperly/i18n`. */
export const profileLocale = pgEnum('profile_locale', ['en', 'es']);

/** Kinds of documents the user expects to upload. */
export const profileDocumentType = pgEnum('profile_document_type', ['papers', 'books', 'legal', 'reports', 'notes']);

/** How the user heard about Paperly. */
export const profileReferralSource = pgEnum('profile_referral_source', ['search_engine', 'social_media', 'friend_or_colleague', 'university_or_work', 'other']);

export const userProfiles = pgTable('user_profiles', {
	userId: uuid('user_id')
		.primaryKey()
		.references(() => user.id, { onDelete: 'cascade' }),
	useCase: profileUseCase('use_case').notNull(),
	field: profileField('field').notNull(),
	answerLanguage: profileAnswerLanguage('answer_language').notNull(),
	/** The interface language the onboarding was completed in. */
	locale: profileLocale('locale').default('en').notNull(),
	/** Empty when the user skipped the question. */
	documentTypes: profileDocumentType('document_types').array().default([]).notNull(),
	/** ISO 3166-1 alpha-2 code, e.g. `PE`. */
	country: text('country').notNull(),
	/** `null` when the user skipped the question. */
	referralSource: profileReferralSource('referral_source'),
	onboardingCompletedAt: timestamp('onboarding_completed_at', { withTimezone: true }).defaultNow().notNull(),
	/** When the user finished or skipped the product tour; `null` until then, so it shows once. */
	tourCompletedAt: timestamp('tour_completed_at', { withTimezone: true }),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
});
