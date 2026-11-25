/**
 * Renews ended billing periods in `subscriptions`. Run it daily (see the
 * `renew-billing-periods` Trigger.dev task); `periodAt` keeps balances right
 * between runs.
 *
 * @module
 */

import { db } from '@paperly/database';
import { subscriptions } from '@paperly/database/schema';
import { and, asc, eq, lte } from 'drizzle-orm';
import { attempt, type BillingResult } from '../errors';
import { periodAt } from '../plans/plan';

/** Subscriptions read and renewed per round. */
const BATCH_SIZE = 500;

/**
 * Moves every subscription whose period has ended to the period that
 * contains `at`. Each update only applies if the stored period is still the
 * one that was read, so running it twice, or concurrently, changes nothing.
 *
 * @param at - The moment to renew to. Defaults to now.
 * @returns How many subscriptions were renewed, or a `database_error`.
 */
export async function renewEndedPeriods(at: Date = new Date()): Promise<BillingResult<number>> {
	return await attempt('Could not renew the billing periods.', async () => {
		let renewed = 0;
		while (true) {
			const ended = await db
				.select({ end: subscriptions.currentPeriodEnd, id: subscriptions.id, start: subscriptions.currentPeriodStart })
				.from(subscriptions)
				.where(lte(subscriptions.currentPeriodEnd, at))
				.orderBy(asc(subscriptions.id))
				.limit(BATCH_SIZE);
			if (ended.length === 0) return renewed;

			const updated = await db.transaction(async tx => {
				let count = 0;
				for (const row of ended) {
					const period = periodAt({ end: row.end, start: row.start }, at);
					const result = await tx
						.update(subscriptions)
						.set({ currentPeriodEnd: period.end, currentPeriodStart: period.start })
						.where(and(eq(subscriptions.id, row.id), eq(subscriptions.currentPeriodEnd, row.end)))
						.returning({ id: subscriptions.id });
					count += result.length;
				}
				return count;
			});
			renewed += updated;
		}
	});
}
