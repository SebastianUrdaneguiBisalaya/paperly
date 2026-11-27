import { apiSuccess, fromAuthError, fromBillingError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { getSignInMethods } from '@paperly/auth';
import { getBillingSummary } from '@paperly/billing';

/**
 * The session user with how they sign in, their plan and credit balance.
 * Repairs accounts whose sign-up provisioning failed.
 */
export const GET = route({
	auth: 'account',
	handler: async ({ session }) => {
		const { email, id, image, name } = session.user;
		const [billing, signIn] = await Promise.all([getBillingSummary(id), getSignInMethods(id)]);
		if (!billing.ok) return fromBillingError(billing.error);
		if (!signIn.ok) return fromAuthError(signIn.error);
		return apiSuccess({ ...billing.data, user: { email, id, image: image ?? null, name, signIn: signIn.data } });
	},
});
