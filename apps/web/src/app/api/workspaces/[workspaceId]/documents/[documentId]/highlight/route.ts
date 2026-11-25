import { fromAuthError } from '@paperly/api';
import { documentParamsSchema, getCitationHighlight, highlightQuerySchema, route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';

/** Where the cited blocks (`?blockIds=b1,b2`) are on the original, or their text on scanned pages. */
export const GET = route({
	handler: async ({ params, query, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		return await getCitationHighlight(access.data, params.documentId, query.blockIds);
	},
	params: documentParamsSchema,
	query: highlightQuerySchema,
});
