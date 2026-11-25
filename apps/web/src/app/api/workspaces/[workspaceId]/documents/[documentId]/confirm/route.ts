import { fromAuthError } from '@paperly/api';
import { confirmDocumentUpload, documentParamsSchema, route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';

/** Confirms the document's upload and starts its processing. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:write');
		if (!access.ok) return fromAuthError(access.error);
		return await confirmDocumentUpload(access.data, params.documentId);
	},
	params: documentParamsSchema,
});
