import { apiSuccess, fromAuthError, fromChatError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { conversationMessagesQuerySchema, conversationParamsSchema, deleteConversation, getConversation, renameConversation, renameConversationBodySchema } from '@paperly/chat';

/** The conversation with its latest messages (or those before `cursor`) and the citations of each answer. */
export const GET = route({
	handler: async ({ params, query, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getConversation(access.data, params.conversationId, query);
		return result.ok ? apiSuccess(result.data) : fromChatError(result.error);
	},
	params: conversationParamsSchema,
	query: conversationMessagesQuerySchema,
});

/** Renames the conversation. */
export const PATCH = route({
	body: renameConversationBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await renameConversation(access.data, params.conversationId, body);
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
