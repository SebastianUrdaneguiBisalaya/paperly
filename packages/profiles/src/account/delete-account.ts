/**
 * Deleting an account: the user confirms with a code emailed to them, then
 * everything is deleted. Owned workspaces go first (their S3 objects through
 * `cleanup`), then the avatar, then the user row, which cascades to sessions,
 * sign-in accounts, the profile, memberships, chats, reports, subscription and
 * usage. Verification rows of the user are deleted too.
 *
 * @module
 */

import { type AuthError, sendAccountDeletionCode, verifyAccountDeletionCode } from '@paperly/auth';
import { db } from '@paperly/database';
import { user, verification } from '@paperly/database/schema';
import { avatarPrefix } from '@paperly/storage';
import { deleteOwnedWorkspaces } from '@paperly/workspaces';
import { eq, like, or, sql } from 'drizzle-orm';
import { attempt, failure, type ProfileFailure, type ProfileResult, success } from '../errors';
import { fromStorage, getStorage } from '../storage';

/** The session user whose account is deleted. */
export interface AccountOwner {
	readonly email: string;
	readonly id: string;
}

function fromAuth(error: AuthError): ProfileFailure {
	if (error.code === 'invalid_code') return failure('invalid_code', error.message, error);
	if (error.code === 'email_error') return failure('email_error', error.message, error);
	return failure('database_error', error.message, error);
}

/**
 * Emails the user a code to confirm deleting their account, replacing any previous one.
 *
 * @param owner - The session user; never from the client.
 * @returns `true`, `email_error` or `database_error`.
 */
export async function requestAccountDeletion(owner: AccountOwner): Promise<ProfileResult<true>> {
	const sent = await sendAccountDeletionCode(owner);
	return sent.ok ? success(true) : fromAuth(sent.error);
}

/**
 * Deletes the account and all its data once `code` is valid. Each step can be
 * retried: a failure leaves the account in place, and asking for a new code
 * runs the remaining steps again.
 *
 * @param owner - The session user; never from the client.
 * @param code - The code from the email.
 * @returns `true`, `invalid_code`, `workspace_error`, `storage_error` or `database_error`.
 */
export async function deleteAccount(owner: AccountOwner, code: string): Promise<ProfileResult<true>> {
	const verified = await verifyAccountDeletionCode(owner.id, code);
	if (!verified.ok) return fromAuth(verified.error);

	const workspaces = await deleteOwnedWorkspaces(owner.id);
	if (!workspaces.ok) return failure('workspace_error', workspaces.error.message, workspaces.error);

	const avatars = await deleteAvatars(owner.id);
	if (!avatars.ok) return avatars;

	const deleted = await attempt('Could not delete the account.', () =>
		db.transaction(async tx => {
			// Email OTPs are keyed `{type}-otp-{email}` (the email is matched whole, not as a pattern), the deletion code by user id, and sign-in 2FA rows store the user id as their value.
			await tx
				.delete(verification)
				.where(or(sql`right(${verification.identifier}, ${owner.email.length}) = ${owner.email}`, like(verification.identifier, `%${owner.id}%`), eq(verification.value, owner.id)));
			await tx.delete(user).where(eq(user.id, owner.id));
		})
	);
	return deleted.ok ? success(true) : deleted;
}

/** Deletes every uploaded avatar of the user. */
async function deleteAvatars(userId: string): Promise<ProfileResult<true>> {
	const store = getStorage();
	if (!store.ok) return store;
	const prefix = avatarPrefix({ userId });
	if (!prefix.ok) return fromStorage(prefix.error);
	const report = await store.data.deleteByPrefix(prefix.data);
	if (!report.ok) return fromStorage(report.error);
	if (report.data.failed.length > 0) return failure('storage_error', `Could not delete ${report.data.failed.length} avatar objects.`);
	return success(true);
}
