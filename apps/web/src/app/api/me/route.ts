import { apiSuccess, fromAuthError, fromBillingError, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { getSignInMethods } from '@paperly/auth';
import { getBillingSummary } from '@paperly/billing';
import { deleteAccount, deleteAccountBodySchema } from '@paperly/profiles';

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

/**
 * Deletes the session user's account and all its data, confirmed with the
 * code from `POST /api/me/deletion-code`; `422` if the code is wrong or expired.
 */
export const DELETE = route({
	body: deleteAccountBodySchema,
	handler: async ({ body, session }) => {
		const result = await deleteAccount({ email: session.user.email, id: session.user.id }, body.code);
		return result.ok ? apiSuccess({ deleted: true }) : fromProfileError(result.error);
	},
});
