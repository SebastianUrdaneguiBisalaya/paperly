/**
 * Turns the credits of a period grouped by day and feature into the totals of
 * the billing chart. Pure, so it is tested without a database.
 *
 * @module
 */

import type { BillingPeriod } from '../plans/plan';
import type { UsageFeature } from './record-usage';

/** Every feature, in the order the chart shows them. */
export const USAGE_FEATURES = ['vision', 'figure', 'embedding', 'chat', 'report'] as const satisfies readonly UsageFeature[];

/** Credits per feature. */
export type CreditsByFeature = Readonly<Record<UsageFeature, number>>;

/** The credits of one day (UTC) of the period. */
export interface UsageDay {
	readonly credits: CreditsByFeature;
	/** `YYYY-MM-DD`, in UTC. */
	readonly date: string;
	/** All the features of the day. */
	readonly total: number;
}

/** The credits used in a period, for the billing chart. */
export interface UsageSummary {
	/** Every day of the period up to today, oldest first; days without usage are zeros. */
	readonly byDay: readonly UsageDay[];
	readonly byFeature: CreditsByFeature;
	readonly period: BillingPeriod;
	/** All the credits of the period; the same as `credits.used` of `GET /api/me`. */
	readonly used: number;
}

/** The credits of one feature on one day, as summed by the database. */
export interface DailyUsageRow {
	readonly credits: number;
	/** `YYYY-MM-DD`, in UTC. */
	readonly date: string;
	readonly feature: UsageFeature;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Totals per feature and per day, with every feature and every day present.
 *
 * @param rows - The credits per day and feature of the period.
 * @param period - The billing period.
 * @param at - Days after it are left out. Defaults to now.
 */
export function summarizeUsage(rows: readonly DailyUsageRow[], period: BillingPeriod, at: Date = new Date()): UsageSummary {
	const byFeature = zeros();
	const byDate = new Map<string, Record<UsageFeature, number>>();
	for (const row of rows) {
		byFeature[row.feature] += row.credits;
		const day = byDate.get(row.date) ?? zeros();
		day[row.feature] += row.credits;
		byDate.set(row.date, day);
	}

	const last = Math.min(at.getTime(), period.end.getTime() - 1);
	const byDay: UsageDay[] = [];
	for (let day = startOfUtcDay(period.start); day <= last; day += DAY_MS) {
		const date = new Date(day).toISOString().slice(0, 10);
		const credits = rounded(byDate.get(date) ?? zeros());
		byDay.push({ credits, date, total: round(sum(credits)) });
	}

	const totals = rounded(byFeature);
	return { byDay, byFeature: totals, period, used: round(sum(totals)) };
}

function zeros(): Record<UsageFeature, number> {
	return { chat: 0, embedding: 0, figure: 0, report: 0, vision: 0 };
}

function rounded(credits: Readonly<Record<UsageFeature, number>>): CreditsByFeature {
	const result = zeros();
	for (const feature of USAGE_FEATURES) result[feature] = round(credits[feature]);
	return result;
}

function sum(credits: CreditsByFeature): number {
	return USAGE_FEATURES.reduce((total, feature) => total + credits[feature], 0);
}

/** Credits have 3 decimals; strips floating point noise from the sums. */
function round(credits: number): number {
	return Number(credits.toFixed(3));
}

function startOfUtcDay(date: Date): number {
	return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
