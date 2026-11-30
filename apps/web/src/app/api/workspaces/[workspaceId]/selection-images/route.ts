import { apiSuccess, fromAuthError, fromChatError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { signSelectionImage, signSelectionImageBodySchema } from '@paperly/chat';
import { workspaceParamsSchema } from '@paperly/workspaces';

/** Signs the browser upload of an image selected in the viewer (a figure or an area of a page), to ask the chat about it. */
export const POST = route({
	rateLimit: 'upload',
	body: signSelectionImageBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'chat:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await signSelectionImage(access.data, body);
		return result.ok ? apiSuccess(result.data) : fromChatError(result.error);
	},
	params: workspaceParamsSchema,
});
