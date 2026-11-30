import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { signAvatarBodySchema, signAvatarUpload } from '@paperly/profiles';

/** Signs the browser upload of the session user's avatar; `403` if it comes from their Google account. */
export const POST = route({
	rateLimit: 'upload',
	body: signAvatarBodySchema,
	handler: async ({ body, session }) => {
		const result = await signAvatarUpload(session.user.id, body);
		return result.ok ? apiSuccess({ upload: result.data }) : fromProfileError(result.error);
	},
});
