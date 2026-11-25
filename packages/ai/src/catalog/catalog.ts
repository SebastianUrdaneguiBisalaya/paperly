/**
 * Catalog types and fixed choices. The models and their price history live in
 * PostgreSQL (`ai_models`, `model_prices`); this module only maps those rows.
 * Type-only imports from the database, so it loads without a connection.
 *
 * @module
 */

import type { aiCapability, aiModels, aiProvider, modelPrices } from '@paperly/database/schema';

/** What a model may be used for; `structured_output` is report generation. */
export type Capability = (typeof aiCapability.enumValues)[number];

/** The two providers Paperly uses. */
export type Provider = (typeof aiProvider.enumValues)[number];

/** Capabilities a caller can pick a model for; embeddings are fixed. */
export type SelectableCapability = Exclude<Capability, 'embedding'>;

/** Prices in USD per 1M tokens (equal to micro-USD per token). */
export interface TokenPrices {
	readonly cachedInput: number;
	readonly input: number;
	readonly output: number;
}

/** An active model with the price in effect when it was loaded. */
export interface CatalogModel {
	readonly capabilities: readonly Capability[];
	/** The provider's model id. */
	readonly id: string;
	/** Prices that replace {@link CatalogModel.prices} when a call's input exceeds `thresholdTokens`. */
	readonly longContext: { readonly prices: TokenPrices; readonly thresholdTokens: number } | null;
	/** Since when this price applies. */
	readonly priceEffectiveFrom: Date;
	/** The `model_prices` row in effect; store it with the usage. */
	readonly priceId: string;
	/** Prices of a normal call. */
	readonly prices: TokenPrices;
	readonly provider: Provider;
}

/** The model used when a caller does not pick one. */
export const DEFAULT_MODELS: Readonly<Record<SelectableCapability, string>> = {
	chat: 'openai/gpt-oss-20b',
	structured_output: 'gpt-6-luna',
	vision: 'gpt-6-luna',
};

/** The only embedding model. Changing it requires re-embedding every chunk. */
export const EMBEDDING_MODEL_ID = 'text-embedding-3-small';

/** Dimensions of every embedding (`chunks.embedding` is `vector(1536)`). */
export const EMBEDDING_DIMENSIONS = 1536;

type ModelRow = Pick<typeof aiModels.$inferSelect, 'capabilities' | 'id' | 'provider'>;
type PriceRow = typeof modelPrices.$inferSelect;

/**
 * Combines a model row with its price row.
 *
 * @param model - An `ai_models` row.
 * @param price - The `model_prices` row in effect for it.
 */
export function toCatalogModel(model: ModelRow, price: PriceRow): CatalogModel {
	const { longContextCachedInputUsdPer1m: cachedInput, longContextInputUsdPer1m: input, longContextOutputUsdPer1m: output, longContextThresholdTokens: thresholdTokens } = price;
	return {
		capabilities: model.capabilities,
		id: model.id,
		longContext: thresholdTokens !== null && input !== null && cachedInput !== null && output !== null ? { prices: { cachedInput, input, output }, thresholdTokens } : null,
		priceEffectiveFrom: price.effectiveFrom,
		priceId: price.id,
		prices: { cachedInput: price.cachedInputUsdPer1m, input: price.inputUsdPer1m, output: price.outputUsdPer1m },
		provider: model.provider,
	};
}
