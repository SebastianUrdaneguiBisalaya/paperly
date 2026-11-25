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

/** What {@link provisionUser} created or found. */
export interface ProvisionedUser {
	/** The user's personal workspace. */
	readonly workspaceId: string;
}

/**
 * Gives a user the Free plan and a personal workspace with them as `owner`,
 * in one transaction. Safe to call again: an existing subscription or owned
 * workspace is kept.
 *
 * @param userId - The new user's id.
 * @returns The personal workspace id, or a `database_error`.
 */
export async function provisionUser(userId: string): Promise<AuthResult<ProvisionedUser>> {
	return await attempt('Could not set up the new account.', () =>
		db.transaction(async tx => {
			const start = new Date();
			const end = new Date(start);
			end.setUTCMonth(end.getUTCMonth() + 1);

			await tx.insert(subscriptions).values({ currentPeriodEnd: end, currentPeriodStart: start, planId: DEFAULT_PLAN_ID, userId }).onConflictDoNothing({ target: subscriptions.userId });

			const [owned] = await tx.select({ id: workspaces.id }).from(workspaces).where(eq(workspaces.ownerId, userId)).limit(1);
			if (owned) return { workspaceId: owned.id };

			const [workspace] = await tx.insert(workspaces).values({ name: PERSONAL_WORKSPACE_NAME, ownerId: userId }).returning({ id: workspaces.id });
			if (!workspace) throw new Error('The workspace insert returned no row.');
			await tx.insert(workspaceMembers).values({ role: 'owner', userId, workspaceId: workspace.id });
			return { workspaceId: workspace.id };
		})
	);
}
