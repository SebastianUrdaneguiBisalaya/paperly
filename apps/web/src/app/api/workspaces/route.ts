import { apiSuccess, fromWorkspaceError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { createWorkspace, listWorkspaces, workspaceBodySchema } from '@paperly/workspaces';

/** The workspaces the session user is a member of. */
export const GET = route({
	handler: async ({ session }) => {
		const result = await listWorkspaces(session.user.id);
		return result.ok ? apiSuccess(result.data) : fromWorkspaceError(result.error);
	},
});

/** Creates a workspace owned by the session user, if the plan allows it. */
export const POST = route({
	body: workspaceBodySchema,
	handler: async ({ body, session }) => {
		const result = await createWorkspace(session.user.id, body.name);
		return result.ok ? apiSuccess(result.data) : fromWorkspaceError(result.error);
	},
});
