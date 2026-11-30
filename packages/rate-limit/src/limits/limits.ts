/**
 * The named limits of the app, one per kind of route.
 *
 * @module
 */

import type { Duration } from '@upstash/ratelimit';

/** How many requests an identifier may make in a sliding window. */
export interface RateLimitRule {
	readonly requests: number;
	readonly window: Duration;
}

/**
 * Every limit. `auth` is keyed by IP (requests without a session); the others
 * by the session's `userId`.
 *
 * - `auth`: Better Auth endpoints (sign-in, sign-up, OTP...).
 * - `chat`: answering a question in a conversation.
 * - `revision`: asking for a report revision.
 * - `upload`: presigned uploads of documents, selection images and avatars.
 * - `default`: every other API route.
 */
export const RATE_LIMITS = {
	auth: { requests: 10, window: '1 m' },
	chat: { requests: 20, window: '1 m' },
	default: { requests: 120, window: '1 m' },
	revision: { requests: 10, window: '1 m' },
	upload: { requests: 30, window: '1 m' },
} as const satisfies Readonly<Record<string, RateLimitRule>>;

/** The name of a limit in {@link RATE_LIMITS}. */
export type RateLimitName = keyof typeof RATE_LIMITS;
