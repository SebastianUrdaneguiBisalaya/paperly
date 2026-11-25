import { fromAuthError } from '@paperly/api';
import { deleteWorkspace, renameWorkspace, route, workspaceBodySchema, workspaceParamsSchema } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';

/** Renames the workspace. */
export const PATCH = route({
	body: workspaceBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'workspace:update');
		if (!access.ok) return fromAuthError(access.error);
		return await renameWorkspace(access.data, body.name);
	},
	params: workspaceParamsSchema,
});

/** Deletes the workspace with its documents, chats and reports. */
export const DELETE = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'workspace:delete');
		if (!access.ok) return fromAuthError(access.error);
		return await deleteWorkspace(access.data);
	},
	params: workspaceParamsSchema,
});
