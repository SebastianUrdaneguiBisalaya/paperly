/**
 * The named limits of the app, one per kind of route.
 *
 * @module
 */

/** How many requests an identifier may make in a sliding window. */
export interface RateLimitRule {
	readonly requests: number;
	readonly windowSeconds: number;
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
	auth: { requests: 10, windowSeconds: 60 },
	chat: { requests: 20, windowSeconds: 60 },
	default: { requests: 120, windowSeconds: 60 },
	revision: { requests: 10, windowSeconds: 60 },
	upload: { requests: 30, windowSeconds: 60 },
} as const satisfies Readonly<Record<string, RateLimitRule>>;

/** The name of a limit in {@link RATE_LIMITS}. */
export type RateLimitName = keyof typeof RATE_LIMITS;
