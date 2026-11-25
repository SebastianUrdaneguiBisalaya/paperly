/**
 * Reads the catalog from PostgreSQL.
 *
 * @module
 */

import { db } from '@paperly/database';
import { aiModels, modelPrices } from '@paperly/database/schema';
import { asc, desc, eq, lte } from 'drizzle-orm';
import { type AiResult, failure, success } from '../errors';
import { type CatalogModel, type TokenPrices, toCatalogModel } from './catalog';

/**
 * Loads every active model with the price in effect at `at` (the latest
 * `effective_from` not after it). Models without a price yet are left out.
 *
 * @param at - The moment of the call. Defaults to now.
 * @returns The models, or a `database_error`.
 */
export async function loadModels(at: Date = new Date()): Promise<AiResult<readonly CatalogModel[]>> {
	try {
		const [models, prices] = await Promise.all([
			db.select({ capabilities: aiModels.capabilities, id: aiModels.id, provider: aiModels.provider }).from(aiModels).where(eq(aiModels.isActive, true)).orderBy(asc(aiModels.id)),
			db.selectDistinctOn([modelPrices.modelId]).from(modelPrices).where(lte(modelPrices.effectiveFrom, at)).orderBy(modelPrices.modelId, desc(modelPrices.effectiveFrom)),
		]);
		const priceByModel = new Map(prices.map(price => [price.modelId, price]));
		return success(
			models.flatMap(model => {
				const price = priceByModel.get(model.id);
				return price ? [toCatalogModel(model, price)] : [];
			})
		);
	} catch (thrown) {
		console.error('[ai] Failed to load the model catalog:', thrown);
		return failure('database_error', 'Could not load the model catalog.');
	}
}

/** One entry of a model's price history. */
export interface PriceHistoryEntry {
	readonly effectiveFrom: Date;
	readonly id: string;
	readonly prices: TokenPrices;
}

/**
 * Every price a model has had, newest first, including scheduled ones; e.g.
 * to tell users that a model's price changed.
 *
 * @param modelId - The model's id.
 * @returns The history, or a `database_error`.
 */
export async function getPriceHistory(modelId: string): Promise<AiResult<readonly PriceHistoryEntry[]>> {
	try {
		const rows = await db.select().from(modelPrices).where(eq(modelPrices.modelId, modelId)).orderBy(desc(modelPrices.effectiveFrom));
		return success(rows.map(row => ({ effectiveFrom: row.effectiveFrom, id: row.id, prices: { cachedInput: row.cachedInputUsdPer1m, input: row.inputUsdPer1m, output: row.outputUsdPer1m } })));
	} catch (thrown) {
		console.error('[ai] Failed to load the price history:', thrown);
		return failure('database_error', 'Could not load the price history.');
	}
}
