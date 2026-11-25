import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { documentParamsSchema, getCitationHighlight, highlightQuerySchema } from '@paperly/documents';

/** Where the cited blocks (`?blockIds=b1,b2`) are on the original, or their text on scanned pages. */
export const GET = route({
	handler: async ({ params, query, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getCitationHighlight(access.data, params.documentId, query.blockIds);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: documentParamsSchema,
	query: highlightQuerySchema,
});
