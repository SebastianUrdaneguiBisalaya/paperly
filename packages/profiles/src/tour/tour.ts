/**
 * Whether the session user has seen the product tour, which shows once. The
 * user id always comes from the session, never from the client.
 *
 * @module
 */

import { db } from '@paperly/database';
import { userProfiles } from '@paperly/database/schema';
import { and, eq, isNull } from 'drizzle-orm';
import { attempt, failure, type ProfileResult, success } from '../errors';

/** The product tour of a user: seen once finished or skipped. */
export type Tour = { readonly seen: false } | { readonly seen: true; readonly seenAt: Date };

/**
 * Reads whether the user has seen the product tour. The profile is created by
 * the onboarding, so a user who has not completed it gets `not_found`.
 *
 * @param userId - The session user's id; never from the client.
 * @returns The tour, `not_found`, or a `database_error`.
 */
export async function getTour(userId: string): Promise<ProfileResult<Tour>> {
	const rows = await attempt('Could not read the product tour.', () => db.select({ seenAt: userProfiles.tourCompletedAt }).from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1));
	if (!rows.ok) return rows;
	const [row] = rows.data;
	if (!row) return failure('not_found', 'The profile was not found.');
	return success(row.seenAt ? { seen: true, seenAt: row.seenAt } : { seen: false });
}

/**
 * Marks the product tour as seen, when it is finished or skipped. Marking it
 * again keeps the first date.
 *
 * @param userId - The session user's id; never from the client.
 * @returns The seen tour, `not_found`, or a `database_error`.
 */
export async function completeTour(userId: string): Promise<ProfileResult<Tour>> {
	const updated = await attempt('Could not save the product tour.', () =>
		db
			.update(userProfiles)
			.set({ tourCompletedAt: new Date() })
			.where(and(eq(userProfiles.userId, userId), isNull(userProfiles.tourCompletedAt)))
			.returning({ seenAt: userProfiles.tourCompletedAt })
	);
	if (!updated.ok) return updated;
	const [row] = updated.data;
	if (row?.seenAt) return success({ seen: true, seenAt: row.seenAt });
	// Nothing was updated: already seen, or no profile.
	return getTour(userId);
}
