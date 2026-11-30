/**
 * Checks requests against the named limits, with Upstash Redis (sliding window).
 *
 * @module
 */

import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { z } from 'zod';
import { failure, type RateLimitResult, success } from '../errors';
import { RATE_LIMITS, type RateLimitName } from './limits';

/** Milliseconds after which Upstash lets the request through instead of waiting for Redis. */
const REDIS_TIMEOUT_MS = 1000;

const envSchema = z.object({
	UPSTASH_REDIS_REST_TOKEN: z.string().min(1, { error: 'UPSTASH_REDIS_REST_TOKEN is required.' }),
	UPSTASH_REDIS_REST_URL: z.url({ error: 'UPSTASH_REDIS_REST_URL must be a valid URL.' }),
});

/** The counters of one limit, as `Ratelimit.limit()` returns them. */
export interface LimitResponse {
	readonly limit: number;
	readonly remaining: number;
	/** When the window resets, in Unix milliseconds. */
	readonly reset: number;
	readonly success: boolean;
}

/** Counts a request for one limit. `Ratelimit` from `@upstash/ratelimit` satisfies it. */
export interface LimitCounter {
	limit(identifier: string): Promise<LimitResponse>;
}

/** The state of a limit after an allowed request. */
export interface RateLimitStatus {
	readonly limit: number;
	readonly remaining: number;
	/** When the window resets. */
	readonly resetAt: Date;
}

/**
 * Checks requests against {@link RATE_LIMITS}.
 *
 * @example
 * ```ts
 * const created = RateLimiter.fromEnv(process.env);
 * if (!created.ok) throw created.error;
 * const checked = await created.data.check('chat', session.user.id);
 * if (!checked.ok && checked.error.code === 'rate_limited') return tooManyRequests(checked.error.retryAfterSeconds);
 * ```
 */
export class RateLimiter {
	private constructor(
		private readonly counters: Readonly<Record<RateLimitName, LimitCounter>>,
		private readonly now: () => number
	) {}

	/**
	 * Creates a limiter backed by Upstash Redis. No request is sent until a check.
	 *
	 * @param env - Reads `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
	 * @returns The limiter, or `invalid_configuration`.
	 */
	static fromEnv(env: Readonly<Record<string, string | undefined>>): RateLimitResult<RateLimiter> {
		const parsed = envSchema.safeParse(env);
		if (!parsed.success) return failure('invalid_configuration', z.prettifyError(parsed.error), { cause: parsed.error });
		const redis = new Redis({ token: parsed.data.UPSTASH_REDIS_REST_TOKEN, url: parsed.data.UPSTASH_REDIS_REST_URL });
		const counter = (name: RateLimitName): LimitCounter => {
			const rule = RATE_LIMITS[name];
			return new Ratelimit({ limiter: Ratelimit.slidingWindow(rule.requests, rule.window), prefix: `paperly:rate-limit:${name}`, redis, timeout: REDIS_TIMEOUT_MS });
		};
		const counters = { auth: counter('auth'), chat: counter('chat'), default: counter('default'), revision: counter('revision'), upload: counter('upload') };
		return success(new RateLimiter(counters, Date.now));
	}

	/**
	 * Creates a limiter from given counters, e.g. in-memory fakes in tests.
	 *
	 * @param counters - One counter per limit.
	 * @param now - The clock, in Unix milliseconds.
	 */
	static fromCounters(counters: Readonly<Record<RateLimitName, LimitCounter>>, now: () => number = Date.now): RateLimiter {
		return new RateLimiter(counters, now);
	}

	/**
	 * Counts a request of `identifier` against the limit `name`.
	 *
	 * @param name - The limit, see {@link RATE_LIMITS}.
	 * @param identifier - The session's `userId`, or the client IP for `auth`.
	 * @returns The limit's state, `rate_limited` with the seconds to wait, `validation_error` or `unavailable`.
	 */
	async check(name: RateLimitName, identifier: string): Promise<RateLimitResult<RateLimitStatus>> {
		if (identifier.trim() === '') return failure('validation_error', 'The rate limit identifier is empty.');
		try {
			const response = await this.counters[name].limit(identifier);
			if (response.success) return success({ limit: response.limit, remaining: response.remaining, resetAt: new Date(response.reset) });
			const retryAfterSeconds = Math.max(1, Math.ceil((response.reset - this.now()) / 1000));
			return failure('rate_limited', `Too many requests for the "${name}" limit.`, { retryAfterSeconds });
		} catch (thrown) {
			return failure('unavailable', 'Could not reach the rate limit store.', { cause: thrown instanceof Error ? thrown : new Error(String(thrown)) });
		}
	}
}
