/**
 * Reads the credit usage of the session user's current period: the totals of
 * the billing chart and the paginated events of the billing table.
 *
 * @module
 */

import { db } from '@paperly/database';
import { afterCursor, countOf, cursorTimestamp, type Page, type PageQuery, pageQuerySchema, toPage } from '@paperly/database/pagination';
import { usageEvents } from '@paperly/database/schema';
import { and, count, desc, eq, gte, lt, sql } from 'drizzle-orm';
import { attempt, type BillingResult, success } from '../errors';
import { getUserPlan } from '../plans/repository';
import type { UsageFeature } from './record-usage';
import { summarizeUsage, type UsageSummary } from './summarize';

/** The `cursor` and `limit` search params of `GET /api/usage`. */
export const usageQuerySchema = pageQuerySchema;

/** Validated usage search params. */
export type UsageQuery = PageQuery;

/** One AI call charged to the user, for the billing table. */
export interface UsageEvent {
	readonly createdAt: Date;
	readonly credits: number;
	readonly feature: UsageFeature;
	readonly id: string;
}

/** The usage of the current period: its totals and one page of its events, newest first. */
export interface Usage extends UsageSummary {
	readonly events: Page<UsageEvent>;
}

/**
 * The user's usage in the period that contains `at`.
 *
 * @param userId - The session user's id; never from the client.
 * @param query - The page of events to read.
 * @param at - The moment to evaluate. Defaults to now.
 * @returns The usage, `no_subscription`, or a `database_error`.
 */
export async function getUsage(userId: string, query: UsageQuery, at: Date = new Date()): Promise<BillingResult<Usage>> {
	const userPlan = await getUserPlan(userId, at);
	if (!userPlan.ok) return userPlan;
	const { period } = userPlan.data;

	const inPeriod = and(eq(usageEvents.userId, userId), gte(usageEvents.createdAt, period.start), lt(usageEvents.createdAt, period.end));
	const day = sql<string>`to_char(${usageEvents.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
	const read = await attempt('Could not load the usage.', () =>
		Promise.all([
			db
				.select({ credits: sql`sum(${usageEvents.credits})`.mapWith(Number), date: day, feature: usageEvents.feature })
				.from(usageEvents)
				.where(inPeriod)
				.groupBy(day, usageEvents.feature),
			db
				.select({ createdAt: usageEvents.createdAt, credits: usageEvents.credits, cursorAt: cursorTimestamp(usageEvents.createdAt), feature: usageEvents.feature, id: usageEvents.id })
				.from(usageEvents)
				.where(and(inPeriod, query.cursor ? afterCursor(usageEvents.createdAt, usageEvents.id, query.cursor) : undefined))
				.orderBy(desc(usageEvents.createdAt), desc(usageEvents.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(usageEvents).where(inPeriod),
		])
	);
	if (!read.ok) return read;

	const [daily, events, counted] = read.data;
	return success({ ...summarizeUsage(daily, period, at), events: toPage(events, query.limit, countOf(counted)) });
}
