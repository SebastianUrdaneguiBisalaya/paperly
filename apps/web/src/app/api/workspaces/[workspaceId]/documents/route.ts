import { apiSuccess, fromAuthError, fromDocumentError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { listDocuments, signDocumentUpload, signUploadBodySchema } from '@paperly/documents';
import { workspaceParamsSchema } from '@paperly/workspaces';

/** The documents of the workspace. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await listDocuments(access.data);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: workspaceParamsSchema,
});

/** Creates a document and signs its browser upload (presigned POST), if the plan allows it. */
export const POST = route({
	body: signUploadBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await signDocumentUpload(access.data, body);
		return result.ok ? apiSuccess(result.data) : fromDocumentError(result.error);
	},
	params: workspaceParamsSchema,
});
