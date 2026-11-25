/**
 * The workspace role permission matrix: the single place that decides what
 * each role may do. Only `owner` is assigned today.
 *
 * @module
 */

import type { workspaceRole } from '@paperly/database/schema';

/** A member's role in a workspace. */
export type WorkspaceRole = (typeof workspaceRole.enumValues)[number];

/** Every action that can be authorized inside a workspace. */
export const WORKSPACE_PERMISSIONS = [
	'workspace:read',
	'workspace:update',
	'workspace:delete',
	'members:manage',
	'documents:read',
	'documents:write',
	'chat:read',
	'chat:write',
	'reports:read',
	'reports:write',
] as const;

/** An action that can be authorized inside a workspace. */
export type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number];

const READ: readonly WorkspacePermission[] = ['workspace:read', 'documents:read', 'chat:read', 'reports:read'];
const WRITE: readonly WorkspacePermission[] = [...READ, 'documents:write', 'chat:write', 'reports:write'];

/**
 * What each role may do:
 *
 * - `owner`: everything.
 * - `admin`: everything except deleting the workspace.
 * - `member`: read, upload documents, chat and create reports.
 * - `viewer`: read only.
 */
export const ROLE_PERMISSIONS: Readonly<Record<WorkspaceRole, ReadonlySet<WorkspacePermission>>> = {
	admin: new Set([...WRITE, 'workspace:update', 'members:manage']),
	member: new Set(WRITE),
	owner: new Set(WORKSPACE_PERMISSIONS),
	viewer: new Set(READ),
};

/**
 * Whether a role grants a permission.
 *
 * @param role - The member's role.
 * @param permission - The action to check.
 */
export function can(role: WorkspaceRole, permission: WorkspacePermission): boolean {
	return ROLE_PERMISSIONS[role].has(permission);
}
