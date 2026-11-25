import { apiSuccess, fromBillingError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { getBillingSummary } from '@paperly/billing';

/** The session user, their plan and credit balance. Repairs accounts whose sign-up provisioning failed. */
export const GET = route({
	auth: 'account',
	handler: async ({ session }) => {
		const { email, id, image, name } = session.user;
		const billing = await getBillingSummary(id);
		if (!billing.ok) return fromBillingError(billing.error);
		return apiSuccess({ ...billing.data, user: { email, id, image: image ?? null, name } });
	},
});
