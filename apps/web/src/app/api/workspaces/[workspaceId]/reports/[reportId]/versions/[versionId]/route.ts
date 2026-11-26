import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { getVersion, versionParamsSchema } from '@paperly/reports';

/** One version of the report with its content. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getVersion(access.data, params.reportId, params.versionId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: versionParamsSchema,
});
