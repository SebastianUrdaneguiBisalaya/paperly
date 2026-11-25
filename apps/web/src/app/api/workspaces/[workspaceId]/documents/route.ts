import { fromAuthError } from '@paperly/api';
import { listDocuments, route, signDocumentUpload, signUploadBodySchema, workspaceParamsSchema } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';

/** The documents of the workspace. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:read');
		if (!access.ok) return fromAuthError(access.error);
		return await listDocuments(access.data);
	},
	params: workspaceParamsSchema,
});

/** Creates a document and signs its browser upload (presigned POST), if the plan allows it. */
export const POST = route({
	body: signUploadBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'documents:write');
		if (!access.ok) return fromAuthError(access.error);
		return await signDocumentUpload(access.data, body);
	},
	params: workspaceParamsSchema,
});
