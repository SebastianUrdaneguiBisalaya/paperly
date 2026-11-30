import { describe, expect, test } from 'bun:test';
import type { LimitCounter, LimitResponse } from '../limits';
import { type AuthRateLimitRule, AuthRateLimitStore } from './auth-store';

const NOW = 1_000_000;
const RULE: AuthRateLimitRule = { max: 10, window: 60 };

function counterOf(limit: (key: string) => Promise<LimitResponse>): LimitCounter {
	return { limit };
}

describe('AuthRateLimitStore.consume', () => {
	test('allows a request under the limit', async () => {
		const store = AuthRateLimitStore.fromCounters(
			() => counterOf(() => Promise.resolve({ limit: 10, remaining: 9, reset: NOW + 60_000, success: true })),
			() => NOW
		);
		expect(await store.consume('1.2.3.4/sign-in/email', RULE)).toEqual({ allowed: true, retryAfter: null });
	});

	test('denies a request over the limit with the seconds to wait', async () => {
		const store = AuthRateLimitStore.fromCounters(
			() => counterOf(() => Promise.resolve({ limit: 10, remaining: 0, reset: NOW + 4_200, success: false })),
			() => NOW
		);
		expect(await store.consume('1.2.3.4/sign-in/email', RULE)).toEqual({ allowed: false, retryAfter: 5 });
	});

	test('allows the request when the store fails', async () => {
		const store = AuthRateLimitStore.fromCounters(() => counterOf(() => Promise.reject(new Error('network down'))));
		expect(await store.consume('1.2.3.4/sign-in/email', RULE)).toEqual({ allowed: true, retryAfter: null });
	});

	test('creates one counter per rule', async () => {
		const rules: AuthRateLimitRule[] = [];
		const store = AuthRateLimitStore.fromCounters(rule => {
			rules.push(rule);
			return counterOf(() => Promise.resolve({ limit: rule.max, remaining: 1, reset: NOW, success: true }));
		});
		await store.consume('a', RULE);
		await store.consume('b', RULE);
		await store.consume('a', { max: 3, window: 10 });
		expect(rules).toEqual([RULE, { max: 3, window: 10 }]);
	});
});

describe('AuthRateLimitStore.fromEnv', () => {
	test('returns invalid_configuration without the Upstash variables', () => {
		const created = AuthRateLimitStore.fromEnv({});
		expect(created.ok ? null : created.error.code).toBe('invalid_configuration');
	});
});
