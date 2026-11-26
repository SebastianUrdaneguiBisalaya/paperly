import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { rejectRevision, revisionParamsSchema } from '@paperly/reports';

/** Rejects the AI revision; nothing is saved. */
export const POST = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await rejectRevision(access.data, params.reportId, params.revisionId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: revisionParamsSchema,
});
