import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS } from '@paperly/i18n';
import { preferencesSchema, updatePreferences } from '@paperly/profiles';
import { cookies } from 'next/headers';

/**
 * Changes the session user's answer language and/or interface locale; `404`
 * if the onboarding is not completed. A new locale is also kept in the locale
 * cookie, which the proxy reads.
 */
export const PATCH = route({
	body: preferencesSchema,
	handler: async ({ body, session }) => {
		const result = await updatePreferences(session.user.id, body);
		if (!result.ok) return fromProfileError(result.error);
		if (body.locale) (await cookies()).set(LOCALE_COOKIE, result.data.locale, LOCALE_COOKIE_OPTIONS);
		return apiSuccess(result.data);
	},
});
