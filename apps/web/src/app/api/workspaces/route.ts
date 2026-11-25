import { createWorkspace, listWorkspaces, route, workspaceBodySchema } from '@paperly/api/server';

/** The workspaces the session user is a member of. */
export const GET = route({ handler: async ({ session }) => await listWorkspaces(session.user.id) });

/** Creates a workspace owned by the session user, if the plan allows it. */
export const POST = route({
	body: workspaceBodySchema,
	handler: async ({ body, session }) => await createWorkspace(session.user.id, body.name),
});
