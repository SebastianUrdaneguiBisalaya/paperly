import { apiSuccess, fromAuthError, fromReportsError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requireWorkspaceAccess } from '@paperly/auth';
import { commitBodySchema, commitOperations, listVersions, reportParamsSchema } from '@paperly/reports';

/** The versions of the report, newest first. */
export const GET = route({
	handler: async ({ params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:read');
		if (!access.ok) return fromAuthError(access.error);
		const result = await listVersions(access.data, params.reportId);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: reportParamsSchema,
});

/** Commits operations on top of `baseVersion` as a new version; `conflict` (409) when it is outdated. */
export const POST = route({
	body: commitBodySchema,
	handler: async ({ body, params, session }) => {
		const access = await requireWorkspaceAccess(session.user.id, params.workspaceId, 'reports:write');
		if (!access.ok) return fromAuthError(access.error);
		const result = await commitOperations(access.data, params.reportId, body);
		return result.ok ? apiSuccess(result.data) : fromReportsError(result.error);
	},
	params: reportParamsSchema,
});
