import { fromAuthError, fromChatError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { answerPendingMessage, conversationParamsSchema } from '@paperly/chat';

/**
 * Streams the answer to the last message of the conversation when it has none
 * (e.g. the first message, stored with the conversation). Same stream as
 * `POST .../messages`; `409` when an answer is being generated or no question is waiting.
 */
export const POST = route({
	rateLimit: 'chat',
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await answerPendingMessage(access.data, params.conversationId);
		return result.ok ? result.data : fromChatError(result.error);
	},
	params: conversationParamsSchema,
});
