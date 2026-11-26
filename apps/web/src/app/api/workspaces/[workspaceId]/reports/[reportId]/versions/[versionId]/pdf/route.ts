import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { exportVersionPdf, getVersionPdfUrl, versionParamsSchema } from '@paperly/reports';

/** A presigned download URL of the version's PDF; `not_found` until it is exported. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getVersionPdfUrl(access.data, params.reportId, params.versionId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: versionParamsSchema,
});

/** Exports the version to PDF (`exporting`), or answers `ready` when it already was. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await exportVersionPdf(access.data, params.reportId, params.versionId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: versionParamsSchema,
});
