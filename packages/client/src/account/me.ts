/**
 * Queries of `/api/me`.
 *
 * @module
 */

import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { requestApi, unwrap } from '../api/request';

/** The session user, their plan and credit balance, as `/api/me` sends it; plan and credits are `null` with billing off. */
export const meSchema = z
	.object({
		credits: z
			.object({
				/** The plan's credits for the period. */
				granted: z.number(),
				period: z.object({ end: z.coerce.date(), start: z.coerce.date() }).readonly(),
				/** Credits left, never below 0. */
				remaining: z.number(),
				/** Credits charged in the period. */
				used: z.number(),
			})
			.readonly()
			.nullable(),
		plan: z
			.object({
				id: z.string(),
				maxBytesPerFile: z.number(),
				maxDocuments: z.number(),
				maxPagesPerDocument: z.number(),
				maxWorkspaces: z.number(),
				monthlyCredits: z.number(),
				name: z.string(),
			})
			.readonly()
			.nullable(),
		user: z
			.object({
				email: z.string(),
				id: z.string(),
				image: z.string().nullable(),
				name: z.string(),
				/** How the user signs in: a password can be changed; a Google account owns the avatar. */
				signIn: z.object({ google: z.boolean(), password: z.boolean() }).readonly(),
			})
			.readonly(),
	})
	.readonly();

/** The session user, their plan and credit balance. */
export type Me = z.infer<typeof meSchema>;

/** Query keys of the account; invalidating `all` refetches every account query. */
export const accountKeys = {
	all: ['account'] as const,
	me: () => [...accountKeys.all, 'me'] as const,
};

/** The session user, their plan and credits (`GET /api/me`). */
export function meQuery() {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi('/api/me', meSchema, { signal })),
		queryKey: accountKeys.me(),
	});
}
