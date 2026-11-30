import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { reportParamsSchema, requestRevision, requestRevisionBodySchema } from '@paperly/reports';

/**
 * Asks the AI to change the report from the editor. Returns the `revise-report`
 * run and a token to read its operations stream; the change is saved only on accept.
 */
export const POST = route({
	rateLimit: 'revision',
	body: requestRevisionBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await requestRevision(access.data, params.reportId, body, 'editor');
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: reportParamsSchema,
});
