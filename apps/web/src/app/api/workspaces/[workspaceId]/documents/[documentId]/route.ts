import { fromAuthError } from '@paperly/api';
import { deleteDocument, documentParamsSchema, route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';

/** Deletes the document with its blocks and chunks. */
export const DELETE = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:write');
		if (!access.ok) return fromAuthError(access.error);
		return await deleteDocument(access.data, params.documentId);
	},
	params: documentParamsSchema,
});
