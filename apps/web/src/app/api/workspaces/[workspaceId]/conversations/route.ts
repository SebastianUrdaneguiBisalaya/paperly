import { apiSuccess, fromAuthError, fromChatError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { createConversation, createConversationBodySchema, listConversations, listConversationsQuerySchema } from '@paperly/chat';
import { workspaceParamsSchema } from '@paperly/workspaces';

/** One page of the conversations of the workspace, most recently active first, optionally filtered by title (`q`). */
export const GET = route({
	handler: async ({ params, query, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await listConversations(access.data, query);
		return result.ok ? apiSuccess(result.data) : fromChatError(result.error);
	},
	params: workspaceParamsSchema,
	query: listConversationsQuerySchema,
});

/** Creates a conversation in the workspace with its first message, which titles it. */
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
