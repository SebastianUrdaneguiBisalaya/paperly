/**
 * Queries and mutations of `/api/profile`: the answer language and the
 * interface locale.
 *
 * @module
 */

import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { requestApi, unwrap } from '../api/request';

/** The answer languages, as `@paperly/profiles` stores them; `document` answers in each document's language. */
export const ANSWER_LANGUAGES = ['es', 'en', 'document'] as const;

/** The session user's preferences, as `/api/profile` sends them. */
export const preferencesSchema = z.object({ answerLanguage: z.enum(ANSWER_LANGUAGES), locale: z.enum(['en', 'es']) }).readonly();

/** The session user's preferences. */
export type Preferences = z.infer<typeof preferencesSchema>;

/** The preferences to change; at least one. */
export type PreferencesUpdate = Partial<Preferences>;

/** Query keys of the profile; invalidating `all` refetches every profile query. */
export const profileKeys = {
	all: ['profile'] as const,
	preferences: () => [...profileKeys.all, 'preferences'] as const,
};

/** The session user's preferences (`GET /api/profile`). */
export function preferencesQuery() {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi('/api/profile', preferencesSchema, { signal })),
		queryKey: profileKeys.preferences(),
	});
}

/**
 * Changes the preferences (`PATCH /api/profile`); a new locale is also saved
 * in the locale cookie by the server. The cached preferences are replaced by
 * the response.
 */
export function useUpdatePreferences() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (update: PreferencesUpdate) =>
			unwrap(await requestApi('/api/profile', preferencesSchema, { body: JSON.stringify(update), headers: { 'Content-Type': 'application/json' }, method: 'PATCH' })),
		onSuccess: preferences => queryClient.setQueryData(profileKeys.preferences(), preferences),
	});
}
