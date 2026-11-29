import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { requestAccountDeletion } from '@paperly/profiles';

/** Emails the session user a code to confirm deleting their account (`DELETE /api/me`). */
export const POST = route({
	handler: async ({ session }) => {
		const result = await requestAccountDeletion({ email: session.user.email, id: session.user.id });
		return result.ok ? apiSuccess({ sent: true }) : fromProfileError(result.error);
	},
});
