/**
 * `@paperly/auth`: Better Auth server for Paperly, plus session and workspace
 * authorization. Use `@paperly/auth/client` in the browser.
 *
 * @example
 * ```ts
 * // app/api/auth/[...all]/route.ts
 * import { auth } from '@paperly/auth';
 * import { toNextJsHandler } from 'better-auth/next-js';
 *
 * export const { GET, POST } = toNextJsHandler(auth);
 *
 * // Any workspace route: session first, then access, then filter by workspaceId.
 * const session = await requireSession(request.headers);
 * if (!session.ok) return toResponse(session.error);
 * const access = await requireWorkspaceAccess(session.data.user.id, workspaceId, 'documents:read');
 * if (!access.ok) return toResponse(access.error);
 * ```
 *
 * @packageDocumentation
 */

export { type Auth, auth, type Session } from './authentication/auth';
export { DELETION_CODE_LENGTH, sendAccountDeletionCode, verifyAccountDeletionCode } from './authentication/deletion-code';
export { googleCredentials } from './authentication/env';
export { DEFAULT_PLAN_ID, PERSONAL_WORKSPACE_NAME, type ProvisionedUser, provisionUser } from './authentication/provisioning';
export { requireAccount, requireSession } from './authentication/session';
export { getSignInMethods, type SignInMethods, signInMethodsOf } from './authentication/sign-in-methods';
export { can, ROLE_PERMISSIONS, WORKSPACE_PERMISSIONS, type WorkspacePermission, type WorkspaceRole } from './authorization/permissions';
export { requireWorkspaceAccess, type WorkspaceAccess } from './authorization/workspace-access';
export { AuthError, type AuthErrorCode, type AuthFailure, type AuthResult, type AuthSuccess } from './errors';
