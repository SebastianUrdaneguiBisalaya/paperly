import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { documentParamsSchema, figuresQuerySchema, listPageFigures } from '@paperly/documents';

/** The figures of a page (`?page=4`) with their position, to select one in the viewer. */
export const GET = route({
	handler: async ({ params, query, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await listPageFigures(access.data, params.documentId, query.page);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: documentParamsSchema,
	query: figuresQuerySchema,
});
