import { apiSuccess, fromAuthError, fromChatError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { conversationParamsSchema, deleteConversation, getConversation } from '@paperly/chat';

/** The conversation with every message and the citations of each answer. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getConversation(access.data, params.conversationId);
		return result.ok ? apiSuccess(result.data) : fromChatError(result.error);
	},
	params: conversationParamsSchema,
});

/** Deletes the conversation with its messages. */
export const DELETE = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await deleteConversation(access.data, params.conversationId);
		return result.ok ? apiSuccess(result.data) : fromChatError(result.error);
	},
	params: conversationParamsSchema,
});
