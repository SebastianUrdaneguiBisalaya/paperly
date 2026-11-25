/**
 * Reads the authenticated user from the Better Auth session cookie.
 *
 * @module
 */

import { type AuthResult, failure, success } from '../errors';
import { auth, type Session } from './auth';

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
