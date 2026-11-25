import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { confirmDocumentUpload, documentParamsSchema } from '@paperly/documents';

/** Confirms the document's upload and starts its processing. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await confirmDocumentUpload(access.data, params.documentId);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: documentParamsSchema,
});
