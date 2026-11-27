/**
 * Updates the preferences of the session user. The user id always comes from
 * the session, never from the client.
 *
 * @module
 */

import { db } from '@paperly/database';
import { userProfiles } from '@paperly/database/schema';
import type { Locale } from '@paperly/i18n';
import { eq } from 'drizzle-orm';
import { attempt, failure, type ProfileResult, success } from '../errors';
import type { AnswerLanguage } from '../onboarding/schemas';
import type { PreferencesUpdate } from './schemas';

/** The user's preferences after an update. */
export interface Preferences {
	readonly answerLanguage: AnswerLanguage;
	readonly locale: Locale;
}

/**
 * Changes the user's answer language and/or interface locale. The profile is
 * created by the onboarding, so a user who has not completed it gets
 * `not_found`.
 *
 * @param userId - The session user's id; never from the client.
 * @param update - Preferences validated with `preferencesSchema`.
 * @returns The preferences after the update, `not_found`, or a `database_error`.
 */
export async function updatePreferences(userId: string, update: PreferencesUpdate): Promise<ProfileResult<Preferences>> {
	const updated = await attempt('Could not update the preferences.', () =>
		db.update(userProfiles).set(update).where(eq(userProfiles.userId, userId)).returning({ answerLanguage: userProfiles.answerLanguage, locale: userProfiles.locale })
	);
	if (!updated.ok) return updated;

	const [row] = updated.data;
	if (!row) return failure('not_found', 'The profile was not found.');
	return success(row);
}
