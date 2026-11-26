import { apiSuccess, fromAuthError, fromChatError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { createConversation, createConversationBodySchema, listConversations } from '@paperly/chat';
import { workspaceParamsSchema } from '@paperly/workspaces';

/** The conversations of the workspace, most recently active first. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await listConversations(access.data);
		return result.ok ? apiSuccess(result.data) : fromChatError(result.error);
	},
	params: workspaceParamsSchema,
});

/** Creates a conversation in the workspace. */
export const POST = route({
	body: createConversationBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await createConversation(access.data, body);
		return result.ok ? apiSuccess(result.data) : fromChatError(result.error);
	},
	params: workspaceParamsSchema,
});
