import { getMe, route } from '@paperly/api/server';

/** The session user, their plan and credit balance. Repairs accounts whose sign-up provisioning failed. */
export const GET = route({ auth: 'account', handler: async ({ session }) => await getMe(session) });
