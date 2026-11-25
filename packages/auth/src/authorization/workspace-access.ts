/**
 * Workspace access checks. Call {@link requireWorkspaceAccess} first in every
 * route that touches workspace data, then filter every query by `workspaceId`.
 *
 * @module
 */

import { db } from '@paperly/database';
import { workspaceMembers, workspaces } from '@paperly/database/schema';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { type AuthResult, attempt, failure, success } from '../errors';
import { can, type WorkspacePermission, type WorkspaceRole } from './permissions';

const workspaceIdSchema = z.uuid();

/** A granted workspace access. */
export interface WorkspaceAccess {
	/** The caller's role in the workspace. */
	readonly role: WorkspaceRole;
	/** The authenticated user. */
	readonly userId: string;
	/** The workspace, safe to use as a query filter. */
	readonly workspaceId: string;
}

/**
 * Checks that a user may perform an action in a workspace.
 *
 * Users who are not members, invalid ids, missing workspaces and workspaces
 * being deleted all return `not_found`, so a workspace's existence is never
 * revealed. Members whose role lacks the permission get `forbidden`.
 *
 * @param userId - The session user's id, from {@link requireSession}; never from the client.
 * @param workspaceId - The workspace from the request.
 * @param permission - The action to authorize.
 * @returns The granted access, or an `AuthError`.
 *
 * @example
 * ```ts
 * const access = await requireWorkspaceAccess(session.data.user.id, params.workspaceId, 'documents:write');
 * if (!access.ok) return toResponse(access.error); // 404 / 403
 * ```
 */
export async function requireWorkspaceAccess(userId: string, workspaceId: string, permission: WorkspacePermission): Promise<AuthResult<WorkspaceAccess>> {
	const parsed = workspaceIdSchema.safeParse(workspaceId);
	if (!parsed.success) return failure('not_found', 'Workspace not found.');

	const rows = await attempt('Could not check workspace access.', () =>
		db
			.select({ role: workspaceMembers.role })
			.from(workspaceMembers)
			.innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
			.where(and(eq(workspaceMembers.workspaceId, parsed.data), eq(workspaceMembers.userId, userId), eq(workspaces.status, 'active')))
			.limit(1)
	);
	if (!rows.ok) return rows;

	const member = rows.data[0];
	if (!member) return failure('not_found', 'Workspace not found.');
	if (!can(member.role, permission)) return failure('forbidden', 'You do not have permission to do this.');

	return success({ role: member.role, userId, workspaceId: parsed.data });
}
