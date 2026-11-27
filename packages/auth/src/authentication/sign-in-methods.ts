/**
 * How a user signs in, from their Better Auth accounts: decides whether they
 * can change their password and upload their own avatar.
 *
 * @module
 */

import { db } from '@paperly/database';
import { account } from '@paperly/database/schema';
import { eq } from 'drizzle-orm';
import { type AuthResult, attempt, success } from '../errors';

/** The Better Auth provider id of an email and password account. */
const PASSWORD_PROVIDER = 'credential';

/** The Better Auth provider id of a Google account. */
const GOOGLE_PROVIDER = 'google';

/** The ways a user signs in. */
export interface SignInMethods {
	/** Signs in with Google, which owns the avatar: it cannot be changed in Paperly. */
	readonly google: boolean;
	/** Has a password, which can be changed. */
	readonly password: boolean;
}

/**
 * Whether the user signs in with email and password and/or with Google.
 *
 * @param providerIds - The `provider_id` of each of the user's accounts.
 */
export function signInMethodsOf(providerIds: readonly string[]): SignInMethods {
	return { google: providerIds.includes(GOOGLE_PROVIDER), password: providerIds.includes(PASSWORD_PROVIDER) };
}

/**
 * Reads how the user signs in.
 *
 * @param userId - The session user's id; never from the client.
 * @returns The sign-in methods, or a `database_error`.
 */
export async function getSignInMethods(userId: string): Promise<AuthResult<SignInMethods>> {
	const rows = await attempt('Could not read the sign-in methods.', () => db.select({ providerId: account.providerId }).from(account).where(eq(account.userId, userId)));
	if (!rows.ok) return rows;
	return success(signInMethodsOf(rows.data.map(row => row.providerId)));
}
