/**
 * Catalog models for local tests, mirroring the seeded catalog
 * (`packages/database/migrations/0006_seed_ai_models.sql`).
 *
 * @module
 */

import type { CatalogModel } from '../catalog/catalog';

const since = new Date('2026-11-24T00:00:00Z');
const openaiLongContext = (input: number, cachedInput: number, output: number) => ({ prices: { cachedInput, input, output }, thresholdTokens: 272_000 });

export const TEST_MODELS: readonly CatalogModel[] = [
	{
		capabilities: ['chat'],
		id: 'openai/gpt-oss-20b',
		longContext: null,
		priceEffectiveFrom: since,
		priceId: 'price-20b',
		prices: { cachedInput: 0.0375, input: 0.075, output: 0.3 },
		provider: 'groq',
	},
	{
		capabilities: ['chat'],
		id: 'openai/gpt-oss-120b',
		longContext: null,
		priceEffectiveFrom: since,
		priceId: 'price-120b',
		prices: { cachedInput: 0.075, input: 0.15, output: 0.6 },
		provider: 'groq',
	},
	{
		capabilities: ['chat', 'vision', 'structured_output'],
		id: 'gpt-6-luna',
		longContext: openaiLongContext(0.2, 0.02, 0.75),
		priceEffectiveFrom: since,
		priceId: 'price-luna',
		prices: { cachedInput: 0.01, input: 0.1, output: 0.5 },
		provider: 'openai',
	},
	{
		capabilities: ['chat', 'vision'],
		id: 'gpt-6.1-terra',
		longContext: openaiLongContext(2, 0.1, 7.5),
		priceEffectiveFrom: since,
		priceId: 'price-terra',
		prices: { cachedInput: 0.05, input: 1, output: 5 },
		provider: 'openai',
	},
	{
		capabilities: ['structured_output'],
		id: 'gpt-6.2-sol',
		longContext: openaiLongContext(4, 0.2, 15),
		priceEffectiveFrom: since,
		priceId: 'price-sol',
		prices: { cachedInput: 0.1, input: 2, output: 10 },
		provider: 'openai',
	},
	{
		capabilities: ['embedding'],
		id: 'text-embedding-3-small',
		longContext: null,
		priceEffectiveFrom: since,
		priceId: 'price-embed',
		prices: { cachedInput: 0, input: 0.02, output: 0 },
		provider: 'openai',
	},
];

/** The test model with this id; throws when missing so tests fail loudly. */
export function testModel(id: string): CatalogModel {
	const model = TEST_MODELS.find(candidate => candidate.id === id);
	if (!model) throw new Error(`No test model "${id}".`);
	return model;
}
