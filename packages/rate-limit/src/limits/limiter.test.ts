import { describe, expect, test } from 'bun:test';
import type { RateLimitError, RateLimitResult } from '../errors';
import { type LimitCounter, type LimitResponse, RateLimiter } from './limiter';
import type { RateLimitName } from './limits';

const NOW = 1_000_000;

function counters(limit: (identifier: string) => Promise<LimitResponse>): Record<RateLimitName, LimitCounter> {
	const counter: LimitCounter = { limit };
	return { auth: counter, chat: counter, default: counter, revision: counter, upload: counter };
}

function respond(response: LimitResponse): () => Promise<LimitResponse> {
	return () => Promise.resolve(response);
}

function errorOf<T>(result: RateLimitResult<T>): RateLimitError | null {
	return result.ok ? null : result.error;
}

describe('RateLimiter.check', () => {
	test('returns the state of an allowed request', async () => {
		const limiter = RateLimiter.fromCounters(counters(respond({ limit: 20, remaining: 19, reset: NOW + 60_000, success: true })), () => NOW);
		const checked = await limiter.check('chat', 'user-1');
		expect(checked).toEqual({ data: { limit: 20, remaining: 19, resetAt: new Date(NOW + 60_000) }, ok: true });
	});

	test('returns rate_limited with the seconds until the window resets', async () => {
		const limiter = RateLimiter.fromCounters(counters(respond({ limit: 20, remaining: 0, reset: NOW + 12_300, success: false })), () => NOW);
		const error = errorOf(await limiter.check('chat', 'user-1'));
		expect(error?.code).toBe('rate_limited');
		expect(error?.retryAfterSeconds).toBe(13);
	});

	test('waits at least one second when the reset is already past', async () => {
		const limiter = RateLimiter.fromCounters(counters(respond({ limit: 20, remaining: 0, reset: NOW - 500, success: false })), () => NOW);
		expect(errorOf(await limiter.check('upload', 'user-1'))?.retryAfterSeconds).toBe(1);
	});

	test('returns unavailable when the store fails', async () => {
		const limiter = RateLimiter.fromCounters(counters(() => Promise.reject(new Error('network down'))));
		expect(errorOf(await limiter.check('default', 'user-1'))?.code).toBe('unavailable');
	});

	test('rejects an empty identifier without counting it', async () => {
		let calls = 0;
		const limiter = RateLimiter.fromCounters(
			counters(() => {
				calls += 1;
				return Promise.resolve({ limit: 10, remaining: 9, reset: NOW, success: true });
			})
		);
		expect(errorOf(await limiter.check('auth', '  '))?.code).toBe('validation_error');
		expect(calls).toBe(0);
	});
});

describe('RateLimiter.fromEnv', () => {
	test('returns invalid_configuration without the Upstash variables', () => {
		expect(errorOf(RateLimiter.fromEnv({}))?.code).toBe('invalid_configuration');
	});

	test('creates the limiter without sending requests', () => {
		expect(RateLimiter.fromEnv({ UPSTASH_REDIS_REST_TOKEN: 'token', UPSTASH_REDIS_REST_URL: 'https://example.upstash.io' }).ok).toBe(true);
	});
});
