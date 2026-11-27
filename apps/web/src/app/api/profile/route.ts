import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS } from '@paperly/i18n';
import { getPreferences, preferencesSchema, updatePreferences } from '@paperly/profiles';
import { cookies } from 'next/headers';

/** The session user's answer language and interface locale; `404` if the onboarding is not completed. */
export const GET = route({
	handler: async ({ session }) => {
		const result = await getPreferences(session.user.id);
		return result.ok ? apiSuccess(result.data) : fromProfileError(result.error);
	},
});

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
