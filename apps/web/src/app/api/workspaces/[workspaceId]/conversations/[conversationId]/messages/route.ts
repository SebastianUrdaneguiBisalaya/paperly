import { fromAuthError, fromChatError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { answerMessage, conversationParamsSchema, sendMessageBodySchema } from '@paperly/chat';

/**
 * Sends a message and streams the answer (AI SDK UI message stream, for
 * `useChat`). Failures before the stream starts use the envelope.
 */
export const POST = route({
	rateLimit: 'chat',
	body: sendMessageBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await answerMessage(access.data, params.conversationId, body);
		return result.ok ? result.data : fromChatError(result.error);
	},
	params: conversationParamsSchema,
});
