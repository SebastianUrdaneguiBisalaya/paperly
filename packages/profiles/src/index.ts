/**
 * `@paperly/profiles`: the user's profile, filled by the onboarding, and
 * whether the user has seen the product tour. The options and the answers
 * schema are also exported, client-safe, from `@paperly/profiles/onboarding`.
 *
 * @example
 * ```ts
 * import { completeOnboarding, onboardingAnswersSchema } from '@paperly/profiles';
 *
 * const answers = onboardingAnswersSchema.parse(body);
 * const result = await completeOnboarding(session.user.id, answers, locale);
 * if (!result.ok) return fromProfileError(result.error); // already_completed → 409
 * ```
 *
 * @packageDocumentation
 */

export { type AccountOwner, deleteAccount, requestAccountDeletion } from './account/delete-account';
export { type DeleteAccountBody, deleteAccountBodySchema } from './account/schemas';
export { type Avatar, confirmAvatar, signAvatarUpload } from './avatar/avatar';
export { isAvatarKey } from './avatar/keys';
export { AVATAR_CONTENT_TYPES, type ConfirmAvatarBody, confirmAvatarBodySchema, MAX_AVATAR_BYTES, type SignAvatarBody, signAvatarBodySchema } from './avatar/schemas';
export { ProfileError, type ProfileErrorCode, type ProfileFailure, type ProfileResult, type ProfileSuccess } from './errors';
export { completeOnboarding, getOnboarding, type Onboarding } from './onboarding/onboarding';
export {
	ANSWER_LANGUAGES,
	type AnswerLanguage,
	DOCUMENT_TYPES,
	type DocumentType,
	FIELDS,
	type Field,
	isCountryCode,
	type OnboardingAnswers,
	onboardingAnswersSchema,
	REFERRAL_SOURCES,
	type ReferralSource,
	USE_CASES,
	type UseCase,
} from './onboarding/schemas';
export { getPreferences, type Preferences, updatePreferences } from './preferences/preferences';
export { type PreferencesUpdate, preferencesSchema } from './preferences/schemas';
export { completeTour, getTour, type Tour } from './tour/tour';
