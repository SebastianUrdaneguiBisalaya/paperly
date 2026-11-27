/**
 * Queries of `/api/usage`: the credits of the current period per feature and
 * per day, and its usage events one page at a time.
 *
 * @module
 */

import { infiniteQueryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { type Page, pageParams, pageSchema } from '../api/page';
import { requestApi, unwrap } from '../api/request';

/** What an AI call was made for. */
export const USAGE_FEATURES = ['vision', 'figure', 'embedding', 'chat', 'report'] as const;

/** What an AI call was made for. */
export type UsageFeature = (typeof USAGE_FEATURES)[number];

const creditsByFeatureSchema = z.object({ chat: z.number(), embedding: z.number(), figure: z.number(), report: z.number(), vision: z.number() }).readonly();

/** One AI call charged to the user. */
export const usageEventSchema = z.object({ createdAt: z.coerce.date(), credits: z.number(), feature: z.enum(USAGE_FEATURES), id: z.string() }).readonly();

/** One AI call charged to the user. */
export type UsageEvent = z.infer<typeof usageEventSchema>;

/** The usage of the current period with one page of its events, as `/api/usage` sends it. */
export const usageSchema = z
	.object({
		/** Every day (UTC) of the period up to today, oldest first. */
		byDay: z.array(z.object({ credits: creditsByFeatureSchema, date: z.string(), total: z.number() }).readonly()).readonly(),
		byFeature: creditsByFeatureSchema,
		events: pageSchema(usageEventSchema),
		period: z.object({ end: z.coerce.date(), start: z.coerce.date() }).readonly(),
		/** The same as `credits.used` of `/api/me`. */
		used: z.number(),
	})
	.readonly();

/** The usage of the current period with one page of its events. */
export type Usage = z.infer<typeof usageSchema>;

/** Query keys of the usage; invalidating `all` refetches every usage query. */
export const usageKeys = {
	all: ['usage'] as const,
};

/** The page param of the first page: no cursor. */
function firstPage(): string | null {
	return null;
}

/**
 * The usage of the current period (`GET /api/usage`): every page carries the
 * totals, and each next page the following usage events, newest first.
 */
export function usageQuery() {
	return infiniteQueryOptions({
		getNextPageParam: (page: Usage) => page.events.nextCursor,
		initialPageParam: firstPage(),
		queryFn: async ({ pageParam, signal }) => unwrap(await requestApi(`/api/usage${pageParams(pageParam)}`, usageSchema, { signal })),
		queryKey: usageKeys.all,
	});
}

/** The events of one loaded page; empty when that page is not loaded. */
export function usageEventsOf(pages: readonly Usage[] | undefined, pageIndex: number): Page<UsageEvent>['items'] {
	return pages?.[pageIndex]?.events.items ?? NO_EVENTS;
}

const NO_EVENTS: readonly UsageEvent[] = [];
