import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { LOCALE_COOKIE, LOCALE_COOKIE_OPTIONS, resolveLocale } from '@paperly/i18n';
import { completeOnboarding, getOnboarding, onboardingAnswersSchema } from '@paperly/profiles';
import { cookies } from 'next/headers';

/** The session user's onboarding: whether it is completed, and its answers. */
export const GET = route({
	handler: async ({ session }) => {
		const result = await getOnboarding(session.user.id);
		return result.ok ? apiSuccess(result.data) : fromProfileError(result.error);
	},
});

/**
 * Saves the session user's answers and completes the onboarding; `409` if it
 * was already completed. The interface locale it was answered in (the same one
 * the proxy served) is saved too, and kept in the locale cookie.
 */
export const POST = route({
	body: onboardingAnswersSchema,
	handler: async ({ body, request, session }) => {
		const cookieStore = await cookies();
		const locale = resolveLocale({ acceptLanguage: request.headers.get('accept-language'), cookie: cookieStore.get(LOCALE_COOKIE)?.value });
		const result = await completeOnboarding(session.user.id, body, locale);
		if (!result.ok) return fromProfileError(result.error);
		cookieStore.set(LOCALE_COOKIE, locale, LOCALE_COOKIE_OPTIONS);
		return apiSuccess(result.data);
	},
});
