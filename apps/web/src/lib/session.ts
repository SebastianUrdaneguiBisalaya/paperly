import { requireSession } from '@paperly/auth';
import { getBillingSummary } from '@paperly/billing';
import { headers } from 'next/headers';
import { cache } from 'react';

/** The request's session, read once per render however many components ask for it. */
export const getSession = cache(async () => requireSession(await headers()));

/** The user's plan and credits, read once per render. */
export const getBilling = cache(async (userId: string) => getBillingSummary(userId));
