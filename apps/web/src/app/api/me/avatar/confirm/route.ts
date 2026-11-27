import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { confirmAvatar, confirmAvatarBodySchema } from '@paperly/profiles';

/** Saves the uploaded avatar as the session user's image. */
export const POST = route({
	body: confirmAvatarBodySchema,
	handler: async ({ body, session }) => {
		const result = await confirmAvatar(session.user.id, body.key);
		return result.ok ? apiSuccess(result.data) : fromProfileError(result.error);
	},
});
