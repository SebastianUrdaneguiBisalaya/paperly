/**
 * Reads and saves the onboarding of the session user. The user id always
 * comes from the session, never from the client.
 *
 * @module
 */

import { db } from '@paperly/database';
import { userProfiles } from '@paperly/database/schema';
import type { Locale } from '@paperly/i18n';
import { eq } from 'drizzle-orm';
import { attempt, failure, type ProfileResult, success } from '../errors';
import type { OnboardingAnswers } from './schemas';

/** The onboarding of a user: its answers once completed. */
export type Onboarding = { readonly answers: null; readonly completed: false } | { readonly answers: OnboardingAnswers; readonly completed: true; readonly completedAt: Date };

/**
 * Reads the user's onboarding.
 *
 * @param userId - The session user's id; never from the client.
 */
export async function getOnboarding(userId: string): Promise<ProfileResult<Onboarding>> {
	const rows = await attempt('Could not read the onboarding.', () =>
		db
			.select({
				answerLanguage: userProfiles.answerLanguage,
				completedAt: userProfiles.onboardingCompletedAt,
				country: userProfiles.country,
				documentTypes: userProfiles.documentTypes,
				field: userProfiles.field,
				referralSource: userProfiles.referralSource,
				useCase: userProfiles.useCase,
			})
			.from(userProfiles)
			.where(eq(userProfiles.userId, userId))
			.limit(1)
	);
	if (!rows.ok) return rows;

	const [row] = rows.data;
	if (!row) return success({ answers: null, completed: false });
	const { completedAt, ...answers } = row;
	return success({ answers, completed: true, completedAt });
}

/**
 * Saves the answers and completes the onboarding. It can be completed only once.
 *
 * @param userId - The session user's id; never from the client.
 * @param answers - Answers validated with `onboardingAnswersSchema`.
 * @param locale - The interface language the onboarding was completed in.
 * @returns The completed onboarding, `already_completed`, or a `database_error`.
 */
export async function completeOnboarding(userId: string, answers: OnboardingAnswers, locale: Locale): Promise<ProfileResult<Onboarding>> {
	const inserted = await attempt('Could not save the onboarding.', () =>
		db
			.insert(userProfiles)
			.values({ ...answers, locale, userId })
			.onConflictDoNothing({ target: userProfiles.userId })
			.returning({ completedAt: userProfiles.onboardingCompletedAt })
	);
	if (!inserted.ok) return inserted;

	const [row] = inserted.data;
	if (!row) return failure('already_completed', 'The onboarding is already completed.');
	return success({ answers, completed: true, completedAt: row.completedAt });
}
