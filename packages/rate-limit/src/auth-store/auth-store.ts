/**
 * Rate limit storage for Better Auth (`rateLimit.customStorage`), backed by
 * Upstash Redis, so its limits hold across serverless instances.
 *
 * @module
 */

import { Ratelimit } from '@upstash/ratelimit';
import { type RateLimitResult, success } from '../errors';
import type { LimitCounter } from '../limits';
import { REDIS_TIMEOUT_MS, redisFromEnv } from '../redis';

/** A Better Auth rate limit rule: `max` requests per `window` seconds. */
export interface AuthRateLimitRule {
	readonly max: number;
	readonly window: number;
}

/** Whether a request is allowed, and the seconds to wait when it is not. */
export interface AuthRateLimitDecision {
	readonly allowed: boolean;
	readonly retryAfter: number | null;
}

/**
 * Counts Better Auth requests in Upstash Redis. Its `consume` matches Better
 * Auth's `BetterAuthRateLimitStorage`, so it can be passed as `customStorage`.
 *
 * @example
 * ```ts
 * const store = AuthRateLimitStore.fromEnv(process.env);
 * if (!store.ok) throw store.error;
 * betterAuth({ rateLimit: { customStorage: store.data, max: 10, window: 60 } });
 * ```
 */
export class AuthRateLimitStore {
	/** One counter per rule; Better Auth uses a few fixed rules. */
	private readonly counters = new Map<string, LimitCounter>();

	private constructor(
		private readonly createCounter: (rule: AuthRateLimitRule) => LimitCounter,
		private readonly now: () => number
	) {}

	/**
	 * Creates a store backed by Upstash Redis. No request is sent until `consume`.
	 *
	 * @param env - Reads `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
	 * @returns The store, or `invalid_configuration`.
	 */
	static fromEnv(env: Readonly<Record<string, string | undefined>>): RateLimitResult<AuthRateLimitStore> {
		const created = redisFromEnv(env);
		if (!created.ok) return created;
		const redis = created.data;
		return success(
			new AuthRateLimitStore(
				rule =>
					new Ratelimit({
						limiter: Ratelimit.slidingWindow(rule.max, `${rule.window} s`),
						prefix: `paperly:rate-limit:auth:${rule.max}-${rule.window}`,
						redis,
						timeout: REDIS_TIMEOUT_MS,
					}),
				Date.now
			)
		);
	}

	/**
	 * Creates a store from a counter factory, e.g. in-memory fakes in tests.
	 *
	 * @param createCounter - Builds the counter of a rule.
	 * @param now - The clock, in Unix milliseconds.
	 */
	static fromCounters(createCounter: (rule: AuthRateLimitRule) => LimitCounter, now: () => number = Date.now): AuthRateLimitStore {
		return new AuthRateLimitStore(createCounter, now);
	}

	/**
	 * Records one request of `key` against `rule`. When Redis fails, the request
	 * is allowed (and logged), so an Upstash outage does not block sign-ins.
	 *
	 * @param key - Better Auth's key (client IP and path).
	 * @param rule - The rule Better Auth applies to the path.
	 */
	consume = async (key: string, rule: AuthRateLimitRule): Promise<AuthRateLimitDecision> => {
		const id = `${rule.max}-${rule.window}`;
		let counter = this.counters.get(id);
		if (!counter) {
			counter = this.createCounter(rule);
			this.counters.set(id, counter);
		}
		try {
			const response = await counter.limit(key);
			if (response.success) return { allowed: true, retryAfter: null };
			return { allowed: false, retryAfter: Math.max(1, Math.ceil((response.reset - this.now()) / 1000)) };
		} catch (thrown) {
			console.error('[rate-limit] Auth rate limit skipped:', thrown);
			return { allowed: true, retryAfter: null };
		}
	};
}
