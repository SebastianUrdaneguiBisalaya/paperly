import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { restoreVersion, versionParamsSchema } from '@paperly/reports';

/** Restores the version as a new version on top of the current one. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await restoreVersion(access.data, params.reportId, params.versionId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: versionParamsSchema,
});
