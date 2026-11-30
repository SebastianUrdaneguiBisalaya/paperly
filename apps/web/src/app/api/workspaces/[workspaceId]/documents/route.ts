import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { listDocuments, listDocumentsQuerySchema, signDocumentUpload, signUploadBodySchema } from '@paperly/documents';
import { workspaceParamsSchema } from '@paperly/workspaces';

/** One page of the documents of the workspace, newest first, optionally filtered by name (`q`). */
export const GET = route({
	handler: async ({ params, query, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await listDocuments(access.data, query);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: workspaceParamsSchema,
	query: listDocumentsQuerySchema,
});

/** Creates a document and signs its browser upload (presigned PUT), if the plan allows it. */
export const POST = route({
	rateLimit: 'upload',
	body: signUploadBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await signDocumentUpload(access.data, body);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: workspaceParamsSchema,
});
