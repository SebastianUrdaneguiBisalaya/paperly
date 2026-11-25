/**
 * Reads the authenticated user from the Better Auth session cookie.
 *
 * @module
 */

import { type AuthResult, failure, success } from '../errors';
import { auth, type Session } from './auth';
import { provisionUser } from './provisioning';

/**
 * Returns the session and its user, or `unauthorized` when there is none.
 * The user id must always come from here, never from the request body or query.
 *
 * @param headers - The incoming request headers (they carry the session cookie).
 *
 * @example
 * ```ts
 * const session = await requireSession(request.headers);
 * if (!session.ok) return toResponse(session.error); // 401
 * const userId = session.data.user.id;
 * ```
 */
export async function requireSession(headers: Headers): Promise<AuthResult<Session>> {
	try {
		const session = await auth.api.getSession({ headers });
		return session ? success(session) : failure('unauthorized', 'You must be signed in.');
	} catch (thrown) {
		return failure('unauthorized', 'You must be signed in.', thrown instanceof Error ? thrown : new Error('Could not read the session.', { cause: thrown }));
	}
}

/**
 * Like {@link requireSession}, but also makes sure the account is set up (Free
 * plan and personal workspace), repairing accounts whose sign-up provisioning
 * failed. Meant for `GET /api/me`, which the app calls on load; other routes
 * use {@link requireSession}.
 *
 * @param headers - The incoming request headers (they carry the session cookie).
 * @returns The session, `unauthorized`, or a `database_error` when the account cannot be set up.
 */
export async function requireAccount(headers: Headers): Promise<AuthResult<Session>> {
	const session = await requireSession(headers);
	if (!session.ok) return session;

	const provisioned = await provisionUser(session.data.user.id);
	return provisioned.ok ? session : provisioned;
}
