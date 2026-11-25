import { fromAuthError } from '@paperly/api';
import { createDocumentProgressToken, documentParamsSchema, route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';

/** A read-only Trigger.dev token to follow the document's processing in realtime. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		return await createDocumentProgressToken(access.data, params.documentId);
	},
	params: documentParamsSchema,
});
