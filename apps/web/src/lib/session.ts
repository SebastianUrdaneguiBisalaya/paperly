import { getSignInMethods, requireSession } from '@paperly/auth';
import { getBillingSummary } from '@paperly/billing';
import type { Me } from '@paperly/client';
import { headers } from 'next/headers';
import { cache } from 'react';

/** The request's session, read once per render however many components ask for it. */
export const getSession = cache(async () => requireSession(await headers()));

/** The user's plan and credits, read once per render. */
export const getBilling = cache(async (userId: string) => getBillingSummary(userId));

/** What `GET /api/me` sends, read once per render; `null` without a session or when the billing or the sign-in methods cannot be read. */
export const getMe = cache(async (): Promise<Me | null> => {
	const session = await getSession();
	if (!session.ok) return null;
	const { email, id, image, name } = session.data.user;
	const [billing, signIn] = await Promise.all([getBilling(id), getSignInMethods(id)]);
	return billing.ok && signIn.ok ? { ...billing.data, user: { email, id, image: image ?? null, name, signIn: signIn.data } } : null;
});
