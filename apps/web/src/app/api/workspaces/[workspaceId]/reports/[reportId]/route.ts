import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { deleteReport, getReport, renameReport, renameReportBodySchema, reportParamsSchema } from '@paperly/reports';

/** The report: its status and current version. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await getReport(access.data, params.reportId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: reportParamsSchema,
});

/** Renames the report. */
export const PATCH = route({
	body: renameReportBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await renameReport(access.data, params.reportId, body);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: reportParamsSchema,
});

/** Deletes the report with its versions, revisions and exported PDFs. */
export const DELETE = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await deleteReport(access.data, params.reportId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: reportParamsSchema,
});
