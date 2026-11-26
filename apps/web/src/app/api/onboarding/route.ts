import { apiSuccess, fromProfileError } from '@paperly/api';
import { route } from '@paperly/api/server';
import { completeOnboarding, getOnboarding, onboardingAnswersSchema } from '@paperly/profiles';

/** The session user's onboarding: whether it is completed, and its answers. */
export const GET = route({
	handler: async ({ session }) => {
		const result = await getOnboarding(session.user.id);
		return result.ok ? apiSuccess(result.data) : fromProfileError(result.error);
	},
});

/** Saves the session user's answers and completes the onboarding; `409` if it was already completed. */
export const POST = route({
	body: onboardingAnswersSchema,
	handler: async ({ body, session }) => {
		const result = await completeOnboarding(session.user.id, body);
		return result.ok ? apiSuccess(result.data) : fromProfileError(result.error);
	},
});
