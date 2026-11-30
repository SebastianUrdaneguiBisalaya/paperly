/**
 * `@paperly/rate-limit`: named request limits (sliding window) backed by
 * Upstash Redis, and the Upstash storage of Better Auth's rate limit
 * ({@link AuthRateLimitStore}). Every check returns a {@link RateLimitResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { RateLimiter } from '@paperly/rate-limit';
 *
 * const created = RateLimiter.fromEnv(process.env); // UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
 * if (!created.ok) throw created.error;
 *
 * const checked = await created.data.check('chat', userId);
 * if (!checked.ok) console.error(checked.error.code, checked.error.retryAfterSeconds);
 * ```
 *
 * @packageDocumentation
 */

export { type AuthRateLimitDecision, type AuthRateLimitRule, AuthRateLimitStore } from './auth-store';
export { RateLimitError, type RateLimitErrorCode, type RateLimitErrorOptions, type RateLimitFailure, type RateLimitResult, type RateLimitSuccess } from './errors';
export { type LimitCounter, type LimitResponse, RATE_LIMITS, RateLimiter, type RateLimitName, type RateLimitRule, type RateLimitStatus } from './limits';
