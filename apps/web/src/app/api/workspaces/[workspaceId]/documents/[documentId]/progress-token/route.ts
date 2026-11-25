import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { createDocumentProgressToken, documentParamsSchema } from '@paperly/documents';

/** A read-only Trigger.dev token to follow the document's processing in realtime. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await createDocumentProgressToken(access.data, params.documentId);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: documentParamsSchema,
});
