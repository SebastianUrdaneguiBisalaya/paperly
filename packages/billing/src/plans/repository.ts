/**
 * Reads plans, subscriptions and credit usage from PostgreSQL.
 *
 * @module
 */

import { db } from '@paperly/database';
import { plans, subscriptions, usageEvents } from '@paperly/database/schema';
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import { attempt, type BillingResult, failure, success } from '../errors';
import { isBillingEnabled } from './enabled';
import { type BillingPeriod, type CreditBalance, creditBalance, type Plan, periodAt } from './plan';

/** A user's plan and the billing period in effect. */
export interface UserPlan {
	readonly period: BillingPeriod;
	readonly plan: Plan;
}

/**
 * Loads the user's plan from `subscriptions` + `plans`, with the period that
 * contains `at`.
 *
 * @param userId - The session user's id; never from the client.
 * @param at - The moment to evaluate. Defaults to now.
 * @returns The plan and period, `no_subscription`, or a `database_error`.
 */
export async function getUserPlan(userId: string, at: Date = new Date()): Promise<BillingResult<UserPlan>> {
	const rows = await attempt('Could not load the plan.', () =>
		db
			.select({
				end: subscriptions.currentPeriodEnd,
				id: plans.id,
				maxBytesPerFile: plans.maxBytesPerFile,
				maxDocuments: plans.maxDocuments,
				maxPagesPerDocument: plans.maxPagesPerDocument,
				maxWorkspaces: plans.maxWorkspaces,
				monthlyCredits: plans.monthlyCredits,
				name: plans.name,
				start: subscriptions.currentPeriodStart,
			})
			.from(subscriptions)
			.innerJoin(plans, eq(plans.id, subscriptions.planId))
			.where(eq(subscriptions.userId, userId))
			.limit(1)
	);
	if (!rows.ok) return rows;

	const row = rows.data[0];
	if (!row) return failure('no_subscription', 'The account has no plan.');
	const { end, start, ...plan } = row;
	return success({ period: periodAt({ end, start }, at), plan });
}

/**
 * Credits charged to the user in a period, from `usage_events`.
 *
 * @param userId - The session user's id.
 * @param period - The period to sum.
 */
export async function getUsedCredits(userId: string, period: BillingPeriod): Promise<BillingResult<number>> {
	const rows = await attempt('Could not load the credit usage.', () =>
		db
			.select({ used: sql`coalesce(sum(${usageEvents.credits}), 0)`.mapWith(Number) })
			.from(usageEvents)
			.where(and(eq(usageEvents.userId, userId), gte(usageEvents.createdAt, period.start), lt(usageEvents.createdAt, period.end)))
	);
	if (!rows.ok) return rows;
	return success(rows.data[0]?.used ?? 0);
}

/**
 * The user's credit balance for the period that contains `at`.
 *
 * @param userId - The session user's id; never from the client.
 * @param at - The moment to evaluate. Defaults to now.
 * @returns The balance, `no_subscription`, or a `database_error`.
 */
export async function getCreditBalance(userId: string, at: Date = new Date()): Promise<BillingResult<CreditBalance>> {
	const userPlan = await getUserPlan(userId, at);
	if (!userPlan.ok) return userPlan;
	const used = await getUsedCredits(userId, userPlan.data.period);
	if (!used.ok) return used;
	return success(creditBalance(userPlan.data.plan.monthlyCredits, used.data, userPlan.data.period));
}

/** A user's plan and the credit balance of the period in effect. */
/** The user's plan and credits; both `null` with billing off, when no limit applies. */
export interface BillingSummary {
	readonly credits: CreditBalance | null;
	readonly plan: Plan | null;
}

/**
 * The user's plan and credit balance, reading the plan once.
 *
 * @param userId - The session user's id; never from the client.
 * @param at - The moment to evaluate. Defaults to now.
 * @returns The summary (`null` plan and credits with billing off), `no_subscription`, or a `database_error`.
 */
export async function getBillingSummary(userId: string, at: Date = new Date()): Promise<BillingResult<BillingSummary>> {
	if (!isBillingEnabled()) return success({ credits: null, plan: null });
	const userPlan = await getUserPlan(userId, at);
	if (!userPlan.ok) return userPlan;
	const { period, plan } = userPlan.data;
	const used = await getUsedCredits(userId, period);
	if (!used.ok) return used;
	return success({ credits: creditBalance(plan.monthlyCredits, used.data, period), plan });
}
