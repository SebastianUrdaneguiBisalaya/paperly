import { apiSuccess, fromBillingError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { getUsage, usageQuerySchema } from '@paperly/billing';

/**
 * The session user's credits used in the current period, per feature and per
 * day (billing chart), with one page of its usage events, newest first
 * (billing table).
 */
export const GET = route({
	handler: async ({ query, session }) => {
		const result = await getUsage(session.user.id, query);
		return result.ok ? apiSuccess(result.data) : fromBillingError(result.error);
	},
	query: usageQuerySchema,
});
