import { describe, expect, test } from 'bun:test';
import type { LanguageModelUsage } from 'ai';
import { testModel } from '../testing/fixtures';
import { computeCost, fromEmbeddingUsage, fromLanguageModelUsage } from './cost';

function usage(input: number, cached: number, output: number, noCache?: number): LanguageModelUsage {
	return {
		inputTokenDetails: { cacheReadTokens: cached, cacheWriteTokens: undefined, noCacheTokens: noCache },
		inputTokens: input,
		outputTokenDetails: { reasoningTokens: undefined, textTokens: undefined },
		outputTokens: output,
		totalTokens: input + output,
	};
}

describe('fromLanguageModelUsage', () => {
	test('separates cached tokens from the input total', () => {
		expect(fromLanguageModelUsage(usage(3000, 2000, 500))).toEqual({ cachedInputTokens: 2000, inputTokens: 1000, outputTokens: 500 });
	});

	test('prefers the provider-reported uncached count', () => {
		expect(fromLanguageModelUsage(usage(3000, 2000, 500, 900)).inputTokens).toBe(900);
	});
});

describe('computeCost', () => {
	test('prices uncached, cached and output tokens', () => {
		// gpt-6-luna: 1000 × $0.10 + 2000 × $0.01 + 500 × $0.50 per 1M = 370 micro-USD.
		const cost = computeCost(testModel('gpt-6-luna'), { cachedInputTokens: 2000, inputTokens: 1000, outputTokens: 500 });
		expect(cost.data).toMatchObject({ costMicroUsd: 370, credits: 0.37, modelId: 'gpt-6-luna', modelPriceId: 'price-luna' });
	});

	test('uses the long-context price over 272K input tokens', () => {
		// 300 000 × $0.20 + 1000 × $0.75 per 1M.
		expect(computeCost(testModel('gpt-6-luna'), { cachedInputTokens: 0, inputTokens: 300_000, outputTokens: 1000 }).data?.costMicroUsd).toBe(60_750);
		expect(computeCost(testModel('gpt-6-luna'), { cachedInputTokens: 0, inputTokens: 272_000, outputTokens: 0 }).data?.costMicroUsd).toBe(27_200);
	});

	test('rounds up to a whole micro-dollar without floating point noise', () => {
		expect(computeCost(testModel('openai/gpt-oss-20b'), { cachedInputTokens: 0, inputTokens: 1, outputTokens: 0 }).data?.costMicroUsd).toBe(1);
		expect(computeCost(testModel('gpt-6-luna'), { cachedInputTokens: 0, inputTokens: 30, outputTokens: 0 }).data?.costMicroUsd).toBe(3);
	});

	test('prices embeddings by input tokens only', () => {
		const cost = computeCost(testModel('text-embedding-3-small'), fromEmbeddingUsage({ tokens: 50_000 }));
		expect(cost.data).toMatchObject({ costMicroUsd: 1000, credits: 1 });
	});

	test('uses the price the model was loaded with', () => {
		const luna = testModel('gpt-6-luna');
		const raised = { ...luna, priceId: 'price-luna-2', prices: { ...luna.prices, output: 1 } };
		expect(computeCost(raised, { cachedInputTokens: 0, inputTokens: 0, outputTokens: 1000 }).data).toMatchObject({ costMicroUsd: 1000, modelPriceId: 'price-luna-2' });
	});

	test('rejects invalid counts', () => {
		expect(computeCost(testModel('gpt-6-luna'), { cachedInputTokens: 0, inputTokens: -1, outputTokens: 0 }).error?.code).toBe('invalid_usage');
		expect(computeCost(testModel('gpt-6-luna'), { cachedInputTokens: 0, inputTokens: 1.5, outputTokens: 0 }).error?.code).toBe('invalid_usage');
	});
});
