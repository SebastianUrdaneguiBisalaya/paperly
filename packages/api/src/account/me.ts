/**
 * The signed-in account: user, plan and credit balance, for `GET /api/me`.
 *
 * @module
 */

import type { Session } from '@paperly/auth';
import { type CreditBalance, getCreditBalance, getUserPlan, type Plan } from '@paperly/billing';
import { fromBillingError } from '../envelope/convert';
import { type ApiResponse, apiSuccess } from '../envelope/envelope';

/** The account as the app sees it. */
export interface Me {
	readonly credits: CreditBalance;
	readonly plan: Plan;
	readonly user: {
		readonly email: string;
		readonly id: string;
		readonly image: string | null;
		readonly name: string;
	};
}

/**
 * Loads the session user's plan and credit balance.
 *
 * @param session - The session from `requireAccount`; the only source of the user id.
 */
export async function getMe(session: Session): Promise<ApiResponse<Me>> {
	const { user } = session;
	const [plan, credits] = await Promise.all([getUserPlan(user.id), getCreditBalance(user.id)]);
	if (!plan.ok) return fromBillingError(plan.error);
	if (!credits.ok) return fromBillingError(credits.error);
	return apiSuccess({
		credits: credits.data,
		plan: plan.data.plan,
		user: { email: user.email, id: user.id, image: user.image ?? null, name: user.name },
	});
}
