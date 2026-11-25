/**
 * The model catalog: every model Paperly can call, what it may be used for and
 * what it costs. Prices are USD per 1M tokens, Standard tier. Changing a price
 * here changes the cost of every later call; past usage keeps the cost
 * computed at call time.
 *
 * Sources (2026-11-24): OpenAI https://developers.openai.com/api/docs/pricing,
 * Groq https://groq.com/blog/gpt-oss-improvements-prompt-caching-and-lower-pricing.
 *
 * @module
 */

/** What a model may be used for. */
export const CAPABILITIES = ['chat', 'vision', 'embedding', 'structured_output'] as const;

/** What a model may be used for: `structured_output` is report generation. */
export type Capability = (typeof CAPABILITIES)[number];

/** The two providers Paperly uses. */
export type Provider = 'groq' | 'openai';

/** Prices in USD per 1M tokens. */
export interface TokenPrices {
	readonly cachedInput: number;
	readonly input: number;
	readonly output: number;
}

/** One model of the catalog. */
export interface CatalogModel {
	/** What it may be used for. */
	readonly capabilities: readonly Capability[];
	/** The provider's model id. */
	readonly id: string;
	/** Prices that replace {@link CatalogModel.prices} when a call's input exceeds `thresholdTokens`. */
	readonly longContext: { readonly prices: TokenPrices; readonly thresholdTokens: number } | null;
	/** Prices of a normal call. */
	readonly prices: TokenPrices;
	readonly provider: Provider;
}

/** OpenAI bills prompts over 272K input tokens at the long-context rate. */
const OPENAI_LONG_CONTEXT_TOKENS = 272_000;

/** Every model Paperly can call. */
export const MODEL_CATALOG = [
	{
		capabilities: ['chat'],
		id: 'openai/gpt-oss-20b',
		longContext: null,
		prices: { cachedInput: 0.0375, input: 0.075, output: 0.3 },
		provider: 'groq',
	},
	{
		capabilities: ['chat'],
		id: 'openai/gpt-oss-120b',
		longContext: null,
		prices: { cachedInput: 0.075, input: 0.15, output: 0.6 },
		provider: 'groq',
	},
	{
		capabilities: ['chat', 'vision', 'structured_output'],
		id: 'gpt-6-luna',
		longContext: { prices: { cachedInput: 0.02, input: 0.2, output: 0.75 }, thresholdTokens: OPENAI_LONG_CONTEXT_TOKENS },
		prices: { cachedInput: 0.01, input: 0.1, output: 0.5 },
		provider: 'openai',
	},
	{
		capabilities: ['chat', 'vision'],
		id: 'gpt-6.1-terra',
		longContext: { prices: { cachedInput: 0.1, input: 2, output: 7.5 }, thresholdTokens: OPENAI_LONG_CONTEXT_TOKENS },
		prices: { cachedInput: 0.05, input: 1, output: 5 },
		provider: 'openai',
	},
	{
		capabilities: ['structured_output'],
		id: 'gpt-6.2-sol',
		longContext: { prices: { cachedInput: 0.2, input: 4, output: 15 }, thresholdTokens: OPENAI_LONG_CONTEXT_TOKENS },
		prices: { cachedInput: 0.1, input: 2, output: 10 },
		provider: 'openai',
	},
	{
		capabilities: ['embedding'],
		id: 'text-embedding-3-small',
		longContext: null,
		prices: { cachedInput: 0, input: 0.02, output: 0 },
		provider: 'openai',
	},
] as const satisfies readonly CatalogModel[];

/** The id of a catalog model. */
export type ModelId = (typeof MODEL_CATALOG)[number]['id'];

/** Capabilities a caller can pick a model for; embeddings are fixed. */
export type SelectableCapability = Exclude<Capability, 'embedding'>;

/** The model used when a caller does not pick one. */
export const DEFAULT_MODELS: Readonly<Record<SelectableCapability, ModelId>> = {
	chat: 'openai/gpt-oss-20b',
	structured_output: 'gpt-6-luna',
	vision: 'gpt-6-luna',
};

/** The only embedding model. Changing it requires re-embedding every chunk. */
export const EMBEDDING_MODEL_ID = 'text-embedding-3-small' satisfies ModelId;

/** Dimensions of every embedding (`chunks.embedding` is `vector(1536)`). */
export const EMBEDDING_DIMENSIONS = 1536;

/**
 * Looks a model up by id.
 *
 * @param id - Any string, e.g. from a request.
 * @returns The model, or `null` when it is not in the catalog.
 */
export function findModel(id: string): CatalogModel | null {
	return MODEL_CATALOG.find(model => model.id === id) ?? null;
}
