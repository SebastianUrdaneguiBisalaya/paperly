import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { completeTour } from '@paperly/profiles';

/** Marks the session user's product tour as seen (finished or skipped), so it does not show again; `404` if the onboarding is not completed. */
export const POST = route({
	handler: async ({ session }) => {
		const result = await completeTour(session.user.id);
		return result.ok ? apiSuccess(result.data) : fromProfileError(result.error);
	},
});
