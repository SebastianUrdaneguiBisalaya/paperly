import { fromAuthError } from '@paperly/api';
import { documentParamsSchema, getDocumentUrl, route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';

/** A presigned URL of the original file, for the viewer. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		return await getDocumentUrl(access.data, params.documentId);
	},
	params: documentParamsSchema,
});
