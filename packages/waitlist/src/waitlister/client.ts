/**
 * The one Waitlister call Paperly makes: adding a subscriber.
 *
 * @module
 */

import { z } from 'zod';
import { failure, success, type WaitlistResult } from '../errors';
import { errorBodySchema, type SignUpResult, signUpResultSchema } from './schemas';

const API_URL = 'https://waitlister.me/api/v1';

/** The account API key and the waitlist to add people to. */
export const waitlisterConfigSchema = z.object({
	/** `WAITLISTER_API_KEY`: the account key (`wl_acct_…`), from Settings → API keys. */
	apiKey: z.string().min(1),
	/** `WAITLISTER_WAITLIST_KEY`: shown on the waitlist's Overview page. */
	waitlistKey: z.string().min(1),
});

export type WaitlisterConfig = z.infer<typeof waitlisterConfigSchema>;

/** Who signs up. */
export interface Subscriber {
	/** The visitor's IP, which Waitlister uses for fraud detection; `null` when unknown. */
	readonly clientIp: string | null;
	readonly email: string;
	readonly name: string;
}

/** What `fetch` is: the global one, or a fake in tests. */
export type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/**
 * Adds a subscriber. Idempotent per email: an existing one comes back with
 * `is_new_sign_up: false`, not as an error.
 *
 * @param config - The API key and the waitlist key.
 * @param subscriber - Who signs up.
 * @param fetcher - Defaults to the global `fetch`.
 * @returns The result, or `rejected` (400), `rate_limited` (429), `invalid_configuration` (401, 403 or 404) or `waitlister_error`.
 */
export async function signUp(config: WaitlisterConfig, subscriber: Subscriber, fetcher: Fetch = fetch): Promise<WaitlistResult<SignUpResult>> {
	let response: Response;
	try {
		response = await fetcher(`${API_URL}/waitlist/${encodeURIComponent(config.waitlistKey)}/sign-up`, {
			body: JSON.stringify({
				email: subscriber.email,
				metadata: subscriber.clientIp ? { client_ip: subscriber.clientIp } : {},
				name: subscriber.name,
			}),
			headers: { 'Content-Type': 'application/json', 'X-Api-Key': config.apiKey },
			method: 'POST',
		});
	} catch (thrown) {
		return failure('waitlister_error', 'Could not reach Waitlister.', thrown instanceof Error ? thrown : undefined);
	}

	const body = await response.json().catch(() => null);
	if (response.ok) {
		const parsed = signUpResultSchema.safeParse(body);
		return parsed.success ? success(parsed.data) : failure('waitlister_error', 'Waitlister answered an unexpected sign-up result.', parsed.error);
	}

	const error = errorBodySchema.safeParse(body);
	const message = error.success ? (error.data.message ?? error.data.error) : undefined;
	if (response.status === 400) return failure('rejected', message ?? 'Waitlister rejected the email.');
	if (response.status === 429) return failure('rate_limited', 'Too many sign-ups right now.');
	if (response.status === 401 || response.status === 403 || response.status === 404) {
		return failure('invalid_configuration', `Waitlister refused the API key or the waitlist key (HTTP ${response.status}).`);
	}
	return failure('waitlister_error', `Waitlister failed (HTTP ${response.status}).`);
}
