/**
 * `@paperly/ai`: the model catalog, capability-based selection, providers
 * (Groq and OpenAI, through the Vercel AI SDK) and cost computation.
 *
 * @example
 * ```ts
 * import { computeCost, fromLanguageModelUsage, languageModel, selectModel } from '@paperly/ai';
 * import { generateText } from 'ai';
 *
 * const selected = selectModel('chat', requestedModelId);
 * if (!selected.ok) return selected;
 * const model = languageModel(selected.data);
 * if (!model.ok) return model;
 *
 * const result = await generateText({ model: model.data, prompt });
 * const cost = computeCost(selected.data.id, fromLanguageModelUsage(result.usage));
 * ```
 *
 * @packageDocumentation
 */

export {
	CAPABILITIES,
	type Capability,
	type CatalogModel,
	DEFAULT_MODELS,
	EMBEDDING_DIMENSIONS,
	EMBEDDING_MODEL_ID,
	findModel,
	MODEL_CATALOG,
	type ModelId,
	type Provider,
	type SelectableCapability,
	type TokenPrices,
} from './catalog/catalog';
export { type CallCost, computeCost, fromEmbeddingUsage, fromLanguageModelUsage, MICRO_USD_PER_CREDIT, type TokenUsage } from './cost/cost';
export { AiError, type AiErrorCode, type AiFailure, type AiResult, type AiSuccess } from './errors';
export { embeddingModel, languageModel } from './providers/providers';
export { modelsFor, selectModel } from './selection/select-model';
