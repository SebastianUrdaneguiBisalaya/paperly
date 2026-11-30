/**
 * The Upstash Redis client shared by the limiter and the Better Auth store.
 *
 * @module
 */

import { Redis } from '@upstash/redis';
import { z } from 'zod';
import { failure, type RateLimitResult, success } from './errors';

/** Milliseconds after which Upstash lets the request through instead of waiting for Redis. */
export const REDIS_TIMEOUT_MS = 1000;

const envSchema = z.object({
	UPSTASH_REDIS_REST_TOKEN: z.string().min(1, { error: 'UPSTASH_REDIS_REST_TOKEN is required.' }),
	UPSTASH_REDIS_REST_URL: z.url({ error: 'UPSTASH_REDIS_REST_URL must be a valid URL.' }),
});

/**
 * Creates the Upstash Redis client. No request is sent until it is used.
 *
 * @param env - Reads `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
 * @returns The client, or `invalid_configuration`.
 */
export function redisFromEnv(env: Readonly<Record<string, string | undefined>>): RateLimitResult<Redis> {
	const parsed = envSchema.safeParse(env);
	if (!parsed.success) return failure('invalid_configuration', z.prettifyError(parsed.error), { cause: parsed.error });
	return success(new Redis({ token: parsed.data.UPSTASH_REDIS_REST_TOKEN, url: parsed.data.UPSTASH_REDIS_REST_URL }));
}
