/**
 * `@paperly/workspaces`: the session user's workspaces (list, create, rename
 * and delete). Functions that act on one workspace take the
 * `WorkspaceAccess` granted by `requireWorkspaceAccess` from `@paperly/auth`.
 *
 * @example
 * ```ts
 * import { renameWorkspace } from '@paperly/workspaces';
 *
 * const access = await requireWorkspaceAccess(userId, workspaceId, 'workspace:update');
 * if (!access.ok) return fromAuthError(access.error);
 * const renamed = await renameWorkspace(access.data, 'Research');
 * if (!renamed.ok) return fromWorkspaceError(renamed.error);
 * ```
 *
 * @packageDocumentation
 */

export { WorkspaceError, type WorkspaceErrorCode, type WorkspaceFailure, type WorkspaceResult, type WorkspaceSuccess } from './errors';
export { workspaceBodySchema, workspaceParamsSchema } from './workspaces/schemas';
export { createWorkspace, deleteOwnedWorkspaces, deleteWorkspace, listWorkspaces, renameWorkspace, type Workspace } from './workspaces/workspaces';
