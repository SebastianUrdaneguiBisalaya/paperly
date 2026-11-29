/**
 * The emailed one-time code that confirms deleting an account. It works the
 * same for email + password and Google accounts, and keeps a stolen session
 * from deleting the account on its own.
 *
 * The code is stored hashed in Better Auth's `verification` table, with its
 * failed attempts, as `{sha256}:{attempts}`.
 *
 * @module
 */

import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { db } from '@paperly/database';
import { verification } from '@paperly/database/schema';
import { eq } from 'drizzle-orm';
import { type AuthResult, attempt, failure, success } from '../errors';
import { sendDeletionCodeEmail } from './emails';

/** Digits of the code. */
export const DELETION_CODE_LENGTH = 6;
/** How long a code is valid; matches the email text. */
const DELETION_CODE_TTL_MS = 5 * 60 * 1000;
/** Wrong codes allowed before the code stops working. */
export const DELETION_CODE_MAX_ATTEMPTS = 3;

/** The stored code of a user. */
export interface StoredDeletionCode {
	readonly expiresAt: Date;
	/** `{sha256}:{attempts}`. */
	readonly value: string;
}

/** What checking a code against the stored one gives. */
export type DeletionCodeCheck = 'valid' | 'invalid' | 'expired';

function identifierOf(userId: string): string {
	return `delete-account-otp-${userId}`;
}

/** The SHA-256 of a code, in hex: what is stored and compared. */
export function hash(code: string): string {
	return createHash('sha256').update(code).digest('hex');
}

/** The value stored for a code `digest` after `attempts` failed tries. */
function storedValue(digest: string, attempts: number): string {
	return `${digest}:${attempts}`;
}

/** Splits a stored value; a malformed one has no attempts left. */
function parse(value: string): { readonly attempts: number; readonly digest: string } {
	const [digest = '', attempts = ''] = value.split(':');
	const count = Number.parseInt(attempts, 10);
	return { attempts: Number.isNaN(count) ? DELETION_CODE_MAX_ATTEMPTS : count, digest };
}

/**
 * Checks `code` against the stored one: `expired` once its time or its
 * attempts are used up, whatever `code` is.
 */
export function checkDeletionCode(stored: StoredDeletionCode, code: string, now: Date): DeletionCodeCheck {
	const { attempts, digest } = parse(stored.value);
	if (stored.expiresAt.getTime() <= now.getTime() || attempts >= DELETION_CODE_MAX_ATTEMPTS) return 'expired';
	const expected = Buffer.from(digest, 'hex');
	const given = Buffer.from(hash(code), 'hex');
	return expected.length === given.length && timingSafeEqual(expected, given) ? 'valid' : 'invalid';
}

/** The failure of a wrong, expired or used-up code. */
function invalidCode(): AuthResult<true> {
	return failure('invalid_code', 'The code is wrong or expired.');
}

/**
 * Emails a new deletion code to the user, replacing any previous one.
 *
 * @param user - The session user; never from the client.
 * @returns `true`, `email_error` if the email could not be sent, or `database_error`.
 */
export async function sendAccountDeletionCode(user: { readonly email: string; readonly id: string }): Promise<AuthResult<true>> {
	const code = randomInt(0, 10 ** DELETION_CODE_LENGTH)
		.toString()
		.padStart(DELETION_CODE_LENGTH, '0');
	const identifier = identifierOf(user.id);
	const saved = await attempt('Could not save the deletion code.', () =>
		db.transaction(async tx => {
			await tx.delete(verification).where(eq(verification.identifier, identifier));
			await tx.insert(verification).values({ expiresAt: new Date(Date.now() + DELETION_CODE_TTL_MS), identifier, value: storedValue(hash(code), 0) });
		})
	);
	if (!saved.ok) return saved;
	const sent = await sendDeletionCodeEmail(user.email, code);
	if (!sent.ok) return failure('email_error', 'We could not send the code. Please try again.', sent.error);
	return success(true);
}

/**
 * Checks the code the user typed. A valid code is used up; a wrong one counts
 * as a failed attempt.
 *
 * @param userId - The session user's id; never from the client.
 * @param code - The typed code.
 * @returns `true`, `invalid_code` (wrong, expired or out of attempts), or `database_error`.
 */
export async function verifyAccountDeletionCode(userId: string, code: string): Promise<AuthResult<true>> {
	const found = await attempt('Could not read the deletion code.', () =>
		db
			.select({ expiresAt: verification.expiresAt, id: verification.id, value: verification.value })
			.from(verification)
			.where(eq(verification.identifier, identifierOf(userId)))
			.limit(1)
	);
	if (!found.ok) return found;
	const [stored] = found.data;
	if (!stored) return invalidCode();

	const check = checkDeletionCode(stored, code, new Date());
	if (check !== 'invalid') {
		const usedUp = await attempt('Could not use up the deletion code.', () => db.delete(verification).where(eq(verification.id, stored.id)));
		if (!usedUp.ok) return usedUp;
		return check === 'valid' ? success(true) : invalidCode();
	}
	const { attempts, digest } = parse(stored.value);
	const counted = await attempt('Could not count the failed attempt.', () =>
		db
			.update(verification)
			.set({ value: storedValue(digest, attempts + 1) })
			.where(eq(verification.id, stored.id))
	);
	if (!counted.ok) return counted;
	return invalidCode();
}
