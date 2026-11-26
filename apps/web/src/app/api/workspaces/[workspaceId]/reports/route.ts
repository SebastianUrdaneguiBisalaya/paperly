import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { createReport, createReportBodySchema, listReports, listReportsQuerySchema } from '@paperly/reports';
import { workspaceParamsSchema } from '@paperly/workspaces';

/** One page of the reports of the workspace, newest first, optionally filtered by title (`q`). */
export const GET = route({
	handler: async ({ params, query, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await listReports(access.data, query);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: workspaceParamsSchema,
	query: listReportsQuerySchema,
});

/** Creates a report about its title and starts its generation, if the user has credits left. */
export const POST = route({
	body: createReportBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await createReport(access.data, body);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: workspaceParamsSchema,
});
