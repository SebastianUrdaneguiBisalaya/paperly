/**
 * Records every AI call in `usage_events`; credit balances are summed from it.
 *
 * @module
 */

import type { CallCost, Provider } from '@paperly/ai';
import { db } from '@paperly/database';
import { usageEvents, type usageFeature } from '@paperly/database/schema';
import { attempt, type BillingResult, failure, success } from '../errors';

/** What an AI call was made for. */
export type UsageFeature = (typeof usageFeature.enumValues)[number];

/** One AI call to record. */
export interface UsageRecord {
	/** The call's cost, from `computeCost` of `@paperly/ai`. */
	readonly cost: CallCost;
	readonly feature: UsageFeature;
	readonly provider: Provider;
	readonly userId: string;
	/** The workspace the call was made in; `null` when it belongs to none. */
	readonly workspaceId: string | null;
}

/**
 * Inserts one `usage_events` row with the call's tokens, cost and credits.
 *
 * @param record - The call.
 * @returns The new row's id, or a `database_error`.
 *
 * @example
 * ```ts
 * const cost = computeCost(selected.data, fromLanguageModelUsage(result.usage));
 * if (cost.ok) await recordUsage({ cost: cost.data, feature: 'chat', provider: selected.data.provider, userId, workspaceId });
 * ```
 */
export async function recordUsage(record: UsageRecord): Promise<BillingResult<string>> {
	const { cost } = record;
	const rows = await attempt('Could not record the usage.', () =>
		db
			.insert(usageEvents)
			.values({
				cachedInputTokens: cost.cachedInputTokens,
				costMicroUsd: cost.costMicroUsd,
				credits: cost.credits,
				feature: record.feature,
				inputTokens: cost.inputTokens,
				model: cost.modelId,
				modelPriceId: cost.modelPriceId,
				outputTokens: cost.outputTokens,
				provider: record.provider,
				userId: record.userId,
				workspaceId: record.workspaceId,
			})
			.returning({ id: usageEvents.id })
	);
	if (!rows.ok) return rows;
	const row = rows.data[0];
	if (!row) return failure('database_error', 'Could not record the usage.', { cause: new Error('The usage insert returned no row.') });
	return success(row.id);
}
