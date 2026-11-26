/**
 * `@paperly/ai`: models and their price history (PostgreSQL), capability-based
 * selection, providers (Groq and OpenAI, through the Vercel AI SDK) and cost
 * computation.
 *
 * @example
 * ```ts
 * import { computeCost, fromLanguageModelUsage, languageModel, selectModel } from '@paperly/ai';
 * import { generateText } from 'ai';
 *
 * const selected = await selectModel('chat', requestedModelId); // price in effect now
 * if (!selected.ok) return selected;
 * const model = languageModel(selected.data);
 * if (!model.ok) return model;
 *
 * const result = await generateText({ model: model.data, prompt });
 * const cost = computeCost(selected.data, fromLanguageModelUsage(result.usage));
 * // store cost.data.modelPriceId, costMicroUsd and credits in usage_events
 * ```
 *
 * @packageDocumentation
 */

export {
	type Capability,
	type CatalogModel,
	DEFAULT_MODELS,
	EMBEDDING_DIMENSIONS,
	EMBEDDING_MODEL_ID,
	type Provider,
	type SelectableCapability,
	type TokenPrices,
	toCatalogModel,
} from './catalog/catalog';
export { getPriceHistory, loadModels, type PriceHistoryEntry } from './catalog/repository';
export { type CallCost, computeCost, fromEmbeddingUsage, fromLanguageModelUsage, MICRO_USD_PER_CREDIT, type TokenUsage } from './cost/cost';
export { AiError, type AiErrorCode, type AiFailure, type AiResult, type AiSuccess } from './errors';
export { embeddingModel, languageModel } from './providers/providers';
export { type ChatModelOption, listChatModels, toChatModelOptions } from './selection/chat-models';
export { chooseEmbeddingModel, chooseModel, modelsFor } from './selection/choose-model';
export { selectEmbeddingModel, selectModel } from './selection/select-model';
