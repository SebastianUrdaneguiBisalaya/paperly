import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { acceptRevision, revisionParamsSchema } from '@paperly/reports';

/** Accepts the AI revision: its operations become a new `ai_revise` version. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await acceptRevision(access.data, params.reportId, params.revisionId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: revisionParamsSchema,
});
