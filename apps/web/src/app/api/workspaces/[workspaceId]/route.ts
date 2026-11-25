import { apiSuccess, fromAuthError, fromWorkspaceError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { deleteWorkspace, renameWorkspace, workspaceBodySchema, workspaceParamsSchema } from '@paperly/workspaces';

/** Renames the workspace. */
export const PATCH = route({
	body: workspaceBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'workspace:update');
		if (!access.ok) return fromAuthError(access.error);
		const result = await renameWorkspace(access.data, body.name);
		return result.ok ? apiSuccess(result.data) : fromWorkspaceError(result.error);
	},
	params: workspaceParamsSchema,
});

/** Deletes the workspace with its documents, chats and reports. */
export const DELETE = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'workspace:delete');
		if (!access.ok) return fromAuthError(access.error);
		const result = await deleteWorkspace(access.data);
		return result.ok ? apiSuccess(result.data) : fromWorkspaceError(result.error);
	},
	params: workspaceParamsSchema,
});
