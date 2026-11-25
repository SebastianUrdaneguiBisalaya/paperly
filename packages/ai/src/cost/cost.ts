/**
 * Cost and credits of an AI call, from the AI SDK `usage` and the price the
 * model had when it was loaded for the call. 1 credit = $0.001 = 1000 micro-USD.
 *
 * @module
 */

import type { EmbeddingModelUsage, LanguageModelUsage } from 'ai';
import type { CatalogModel, TokenPrices } from '../catalog/catalog';
import { type AiResult, failure, success } from '../errors';

/** Micro-USD per credit. */
export const MICRO_USD_PER_CREDIT = 1000;

/** Token counts of one call, split the way prices are. */
export interface TokenUsage {
	/** Input tokens read from the provider's cache. */
	readonly cachedInputTokens: number;
	/** Input tokens not served from the cache. */
	readonly inputTokens: number;
	readonly outputTokens: number;
}

/** The cost of one call, ready for `usage_events`. */
export interface CallCost extends TokenUsage {
	/** Real cost in micro-USD, rounded up to a whole micro-dollar. */
	readonly costMicroUsd: number;
	/** Credits charged: `costMicroUsd / 1000`, up to 3 decimals. */
	readonly credits: number;
	readonly modelId: string;
	/** The `model_prices` row used; store it in `usage_events.model_price_id`. */
	readonly modelPriceId: string;
}

/**
 * Splits AI SDK language model usage into uncached input, cached input and
 * output tokens. `inputTokens` includes cached tokens, so they are subtracted.
 *
 * @param usage - `result.usage` (or `totalUsage`) of `generateText` / `streamText`.
 */
export function fromLanguageModelUsage(usage: LanguageModelUsage): TokenUsage {
	const total = usage.inputTokens ?? 0;
	const cached = usage.inputTokenDetails.cacheReadTokens ?? 0;
	return { cachedInputTokens: cached, inputTokens: usage.inputTokenDetails.noCacheTokens ?? Math.max(0, total - cached), outputTokens: usage.outputTokens ?? 0 };
}

/**
 * Converts AI SDK embedding usage; embeddings only have input tokens.
 *
 * @param usage - `result.usage` of `embed` / `embedMany`.
 */
export function fromEmbeddingUsage(usage: EmbeddingModelUsage): TokenUsage {
	return { cachedInputTokens: 0, inputTokens: usage.tokens, outputTokens: 0 };
}

/**
 * Computes the cost of one call with the price the model carries (the one in
 * effect when it was loaded), using the long-context price when the call's
 * whole input exceeds it.
 *
 * @param model - The model that was called, from `selectModel` / `selectEmbeddingModel`.
 * @param usage - Its token counts (see {@link fromLanguageModelUsage}).
 * @returns The cost and credits, or `invalid_usage`.
 *
 * @example
 * ```ts
 * const result = await generateText({ model, prompt });
 * const cost = computeCost(selected, fromLanguageModelUsage(result.usage));
 * ```
 */
export function computeCost(model: CatalogModel, usage: TokenUsage): AiResult<CallCost> {
	const counts = [usage.inputTokens, usage.cachedInputTokens, usage.outputTokens];
	if (!counts.every(count => Number.isInteger(count) && count >= 0)) return failure('invalid_usage', 'Token counts must be non-negative integers.');

	const prices = pricesFor(model, usage.inputTokens + usage.cachedInputTokens);
	// USD per 1M tokens equals micro-USD per token.
	const exact = usage.inputTokens * prices.input + usage.cachedInputTokens * prices.cachedInput + usage.outputTokens * prices.output;
	// Strip floating point noise (e.g. 0.30000000000000004) before rounding up.
	const costMicroUsd = Math.ceil(Number(exact.toFixed(6)));

	return success({ ...usage, costMicroUsd, credits: costMicroUsd / MICRO_USD_PER_CREDIT, modelId: model.id, modelPriceId: model.priceId });
}

function pricesFor(model: CatalogModel, totalInputTokens: number): TokenPrices {
	return model.longContext && totalInputTokens > model.longContext.thresholdTokens ? model.longContext.prices : model.prices;
}
