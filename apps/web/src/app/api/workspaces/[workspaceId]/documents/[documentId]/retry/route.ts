import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { documentParamsSchema, retryDocument } from '@paperly/documents';

/** Starts the processing of a failed document again; `409` if it did not fail. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await retryDocument(access.data, params.documentId);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: documentParamsSchema,
});
