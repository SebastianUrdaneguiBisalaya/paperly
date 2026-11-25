/**
 * Plan limits, billing periods and credit balances, as pure functions. Limits
 * come from the `plans` row, so no code knows about a specific plan.
 *
 * @module
 */

/** The limits of a plan, as stored in `plans`. */
export interface PlanLimits {
	readonly maxBytesPerFile: number;
	/** Documents per workspace. */
	readonly maxDocuments: number;
	readonly maxPagesPerDocument: number;
	readonly maxWorkspaces: number;
	readonly monthlyCredits: number;
}

/** A user's plan. */
export interface Plan extends PlanLimits {
	/** The plan's slug, e.g. `free`. */
	readonly id: string;
	readonly name: string;
}

/** A billing period: `start` included, `end` excluded. */
export interface BillingPeriod {
	readonly end: Date;
	readonly start: Date;
}

/** The credits of a billing period. */
export interface CreditBalance {
	/** The plan's credits for the period. */
	readonly granted: number;
	readonly period: BillingPeriod;
	/** Credits left, never below 0. */
	readonly remaining: number;
	/** Credits charged by `usage_events` in the period. */
	readonly used: number;
}

/**
 * The period that contains `at`. The stored period is rolled forward one
 * month at a time while it has ended, so credits reset monthly even before a
 * renewal is written to `subscriptions`.
 *
 * @param stored - `current_period_start` / `current_period_end` of the subscription.
 * @param at - The moment to evaluate. Defaults to now.
 */
export function periodAt(stored: BillingPeriod, at: Date = new Date()): BillingPeriod {
	let start = stored.start;
	let end = stored.end;
	while (end.getTime() <= at.getTime()) {
		start = end;
		end = addUtcMonths(end, 1);
	}
	return { end, start };
}

/**
 * The balance of a period.
 *
 * @param granted - The plan's `monthly_credits`.
 * @param used - Credits charged in the period.
 * @param period - The period.
 */
export function creditBalance(granted: number, used: number, period: BillingPeriod): CreditBalance {
	// Credits have 3 decimals; strip floating point noise from the subtraction.
	const remaining = Math.max(0, Number((granted - used).toFixed(3)));
	return { granted, period, remaining, used };
}

function addUtcMonths(date: Date, months: number): Date {
	const next = new Date(date);
	next.setUTCMonth(next.getUTCMonth() + months);
	return next;
}
