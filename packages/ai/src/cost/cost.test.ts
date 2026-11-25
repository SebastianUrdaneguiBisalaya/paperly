import { describe, expect, test } from 'bun:test';
import type { LanguageModelUsage } from 'ai';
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
		const cost = computeCost('gpt-6-luna', { cachedInputTokens: 2000, inputTokens: 1000, outputTokens: 500 });
		expect(cost.data).toMatchObject({ costMicroUsd: 370, credits: 0.37, modelId: 'gpt-6-luna' });
	});

	test('uses the long-context price over 272K input tokens', () => {
		// 300 000 × $0.20 + 1000 × $0.75 per 1M.
		expect(computeCost('gpt-6-luna', { cachedInputTokens: 0, inputTokens: 300_000, outputTokens: 1000 }).data?.costMicroUsd).toBe(60_750);
		expect(computeCost('gpt-6-luna', { cachedInputTokens: 0, inputTokens: 272_000, outputTokens: 0 }).data?.costMicroUsd).toBe(27_200);
	});

	test('rounds up to a whole micro-dollar without floating point noise', () => {
		expect(computeCost('openai/gpt-oss-20b', { cachedInputTokens: 0, inputTokens: 1, outputTokens: 0 }).data?.costMicroUsd).toBe(1);
		expect(computeCost('gpt-6-luna', { cachedInputTokens: 0, inputTokens: 30, outputTokens: 0 }).data?.costMicroUsd).toBe(3);
	});

	test('prices embeddings by input tokens only', () => {
		const cost = computeCost('text-embedding-3-small', fromEmbeddingUsage({ tokens: 50_000 }));
		expect(cost.data).toMatchObject({ costMicroUsd: 1000, credits: 1 });
	});

	test('rejects unknown models and invalid counts', () => {
		expect(computeCost('gpt-4o', { cachedInputTokens: 0, inputTokens: 1, outputTokens: 1 }).error?.code).toBe('unknown_model');
		expect(computeCost('gpt-6-luna', { cachedInputTokens: 0, inputTokens: -1, outputTokens: 0 }).error?.code).toBe('invalid_usage');
		expect(computeCost('gpt-6-luna', { cachedInputTokens: 0, inputTokens: 1.5, outputTokens: 0 }).error?.code).toBe('invalid_usage');
	});
});
