/**
 * AI models and their price history. Adding or retiring a model is a row in
 * `ai_models`; changing a price is inserting a row in `model_prices` with its
 * `effective_from` (rows are never updated). The price in effect at a moment
 * is the row with the latest `effective_from` not after it.
 *
 * @module
 */

import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, numeric, pgEnum, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { createdAt, id, updatedAt } from './columns';

export const aiProvider = pgEnum('ai_provider', ['openai', 'groq']);

/** What a model may be used for; `structured_output` is report generation. */
export const aiCapability = pgEnum('ai_capability', ['chat', 'vision', 'embedding', 'structured_output']);

export const aiModels = pgTable('ai_models', {
	/** The provider's model id, e.g. `gpt-6-luna` or `openai/gpt-oss-20b`. */
	id: text('id').primaryKey(),
	provider: aiProvider('provider').notNull(),
	capabilities: aiCapability('capabilities').array().notNull(),
	/** `false` hides the model from selection; its history is kept. */
	isActive: boolean('is_active').default(true).notNull(),
	createdAt: createdAt(),
	updatedAt: updatedAt(),
});

/** USD per 1M tokens, with 6 decimals (e.g. `0.0375`). */
const usdPer1m = (name: string) => numeric(name, { mode: 'number', precision: 12, scale: 6 });

export const modelPrices = pgTable(
	'model_prices',
	{
		id: id(),
		modelId: text('model_id')
			.notNull()
			.references(() => aiModels.id, { onDelete: 'restrict' }),
		inputUsdPer1m: usdPer1m('input_usd_per_1m').notNull(),
		cachedInputUsdPer1m: usdPer1m('cached_input_usd_per_1m').notNull(),
		outputUsdPer1m: usdPer1m('output_usd_per_1m').notNull(),
		/** Input size above which the long-context prices apply; `null` when the model has none. */
		longContextThresholdTokens: integer('long_context_threshold_tokens'),
		longContextInputUsdPer1m: usdPer1m('long_context_input_usd_per_1m'),
		longContextCachedInputUsdPer1m: usdPer1m('long_context_cached_input_usd_per_1m'),
		longContextOutputUsdPer1m: usdPer1m('long_context_output_usd_per_1m'),
		/** When this price starts to apply; may be in the future to schedule a change. */
		effectiveFrom: timestamp('effective_from', { withTimezone: true }).notNull(),
		createdAt: createdAt(),
	},
	table => [
		check(
			'model_prices_long_context_check',
			sql`(${table.longContextThresholdTokens} IS NULL) = (${table.longContextInputUsdPer1m} IS NULL) AND (${table.longContextThresholdTokens} IS NULL) = (${table.longContextCachedInputUsdPer1m} IS NULL) AND (${table.longContextThresholdTokens} IS NULL) = (${table.longContextOutputUsdPer1m} IS NULL)`
		),
		unique('model_prices_model_effective_key').on(table.modelId, table.effectiveFrom),
		index('model_prices_model_effective_idx').on(table.modelId, table.effectiveFrom.desc()),
	]
);
