import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { getPendingRevision, reportParamsSchema } from '@paperly/reports';

/** The AI revision on the current version being written or awaiting accept or reject, or `null`. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getPendingRevision(access.data, params.reportId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: reportParamsSchema,
});
