import { describe, expect, test } from 'bun:test';
import { type Fetch, signUp } from './client';

const CONFIG = { apiKey: 'wl_acct_test', waitlistKey: 'key-1' };
const SUBSCRIBER = { clientIp: '203.0.113.7', email: 'ada@example.com', name: 'Ada' };

function respond(status: number, body: object): { calls: { init: RequestInit; url: string }[]; fetcher: Fetch } {
	const calls: { init: RequestInit; url: string }[] = [];
	return {
		calls,
		fetcher: (url, init) => {
			calls.push({ init, url });
			return Promise.resolve(new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' }, status }));
		},
	};
}

describe('signUp', () => {
	test('posts the subscriber with the API key and the client IP', async () => {
		const { calls, fetcher } = respond(200, { is_new_sign_up: true, is_pending_confirmation: false, message: 'ok', success: true });
		const result = await signUp(CONFIG, SUBSCRIBER, fetcher);
		expect(result).toEqual({ data: { is_new_sign_up: true, is_pending_confirmation: false, success: true }, ok: true });
		expect(calls[0]?.url).toBe('https://waitlister.me/api/v1/waitlist/key-1/sign-up');
		expect(calls[0]?.init.headers).toEqual({ 'Content-Type': 'application/json', 'X-Api-Key': 'wl_acct_test' });
		expect(calls[0]?.init.body).toBe(JSON.stringify({ email: 'ada@example.com', metadata: { client_ip: '203.0.113.7' }, name: 'Ada' }));
	});

	test('an unexpected success body is a waitlister_error', async () => {
		const { fetcher } = respond(200, { ok: 'yes' });
		expect((await signUp(CONFIG, SUBSCRIBER, fetcher)).error?.code).toBe('waitlister_error');
	});

	test('maps the error statuses', async () => {
		expect((await signUp(CONFIG, SUBSCRIBER, respond(400, { message: 'Undeliverable email' }).fetcher)).error?.message).toBe('Undeliverable email');
		expect((await signUp(CONFIG, SUBSCRIBER, respond(429, {}).fetcher)).error?.code).toBe('rate_limited');
		expect((await signUp(CONFIG, SUBSCRIBER, respond(401, {}).fetcher)).error?.code).toBe('invalid_configuration');
		expect((await signUp(CONFIG, SUBSCRIBER, respond(500, {}).fetcher)).error?.code).toBe('waitlister_error');
	});
});
