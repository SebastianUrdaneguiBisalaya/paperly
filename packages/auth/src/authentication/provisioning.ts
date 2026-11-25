/**
 * Sets up a new account: the Free plan subscription and a personal workspace
 * owned by the user.
 *
 * @module
 */

import { db } from '@paperly/database';
import { subscriptions, workspaceMembers, workspaces } from '@paperly/database/schema';
import { eq } from 'drizzle-orm';
import { type AuthResult, attempt } from '../errors';

/** The plan every new account starts on (seeded by the database migrations). */
export const DEFAULT_PLAN_ID = 'free';

/** The name of the workspace created for every new account. */
export const PERSONAL_WORKSPACE_NAME = 'Personal';

/** The outcome of {@link provisionUser}. */
export interface ProvisionedUser {
	/** `true` when this call created the subscription and workspace; `false` when the account was already set up. */
	readonly created: boolean;
}

/**
 * Gives a user the Free plan and a personal workspace with them as `owner`,
 * in one transaction. An account counts as set up once it has a subscription,
 * so calling this again is cheap (one select) and never recreates a workspace
 * the user deleted. Concurrent calls are safe: the subscription's unique
 * `user_id` lets only one of them create the workspace.
 *
 * @param userId - The user's id, from the session.
 * @returns Whether anything was created, or a `database_error`.
 */
export async function provisionUser(userId: string): Promise<AuthResult<ProvisionedUser>> {
	return await attempt('Could not set up the account.', async () => {
		const [existing] = await db.select({ id: subscriptions.id }).from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
		if (existing) return { created: false };

		return await db.transaction(async tx => {
			const start = new Date();
			const end = new Date(start);
			end.setUTCMonth(end.getUTCMonth() + 1);

			const [subscription] = await tx
				.insert(subscriptions)
				.values({ currentPeriodEnd: end, currentPeriodStart: start, planId: DEFAULT_PLAN_ID, userId })
				.onConflictDoNothing({ target: subscriptions.userId })
				.returning({ id: subscriptions.id });
			if (!subscription) return { created: false };

			const [workspace] = await tx.insert(workspaces).values({ name: PERSONAL_WORKSPACE_NAME, ownerId: userId }).returning({ id: workspaces.id });
			if (!workspace) throw new Error('The workspace insert returned no row.');
			await tx.insert(workspaceMembers).values({ role: 'owner', userId, workspaceId: workspace.id });
			return { created: true };
		});
	});
}
