import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { documentParamsSchema, getDocumentUrl } from '@paperly/documents';

/** A presigned URL of the original file, for the viewer. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getDocumentUrl(access.data, params.documentId);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: documentParamsSchema,
});
