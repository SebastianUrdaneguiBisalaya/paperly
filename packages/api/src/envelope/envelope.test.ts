import { describe, expect, test } from 'bun:test';
import { z } from 'zod';
import { fromAiError, fromAuthError, fromBillingError, fromZodError, INTERNAL_MESSAGE } from './convert';
import { API_ERROR_CODES, API_ERROR_STATUS, apiFailure, apiSuccess, statusOf } from './envelope';

describe('error codes', () => {
	test('map to their HTTP status', () => {
		expect(API_ERROR_STATUS).toEqual({
			conflict: 409,
			forbidden: 403,
			internal_error: 500,
			not_found: 404,
			quota_exceeded: 402,
			rate_limited: 429,
			unauthorized: 401,
			validation_error: 422,
		});
		expect(Object.keys(API_ERROR_STATUS).sort()).toEqual([...API_ERROR_CODES].sort());
	});

	test('statusOf uses 200 for success and the code status for failures', () => {
		expect(statusOf(apiSuccess({ id: 1 }))).toBe(200);
		expect(statusOf(apiFailure('quota_exceeded', 'Upgrade your plan.'))).toBe(402);
	});
});

describe('fromZodError', () => {
	test('becomes validation_error with path: message issues', () => {
		const schema = z.object({ name: z.string().min(1, { error: 'Required.' }), tags: z.array(z.string()) });
		const parsed = schema.safeParse({ name: '', tags: ['ok', 3] });
		if (parsed.success) throw new Error('Expected a validation error.');

		const failure = fromZodError(parsed.error);
		expect(failure.ok).toBe(false);
		expect(failure.error.code).toBe('validation_error');
		expect(failure.error.message).toBe('Invalid request.');
		expect(failure.error.issues).toContain('name: Required.');
		expect(failure.error.issues.some(issue => issue.startsWith('tags.1: '))).toBe(true);
	});

	test('reports only the closest branch of a union', () => {
		const schema = z.union([z.object({ a: z.string() }), z.object({ a: z.string(), b: z.number(), c: z.number() })]);
		const parsed = schema.safeParse({ a: 1 });
		if (parsed.success) throw new Error('Expected a validation error.');
		expect(fromZodError(parsed.error).error.issues).toHaveLength(1);
	});
});

describe('fromAuthError', () => {
	test('maps auth codes and hides database details', () => {
		expect(fromAuthError({ code: 'unauthorized', message: 'Sign in.' }).error).toEqual({ code: 'unauthorized', issues: [], message: 'Sign in.' });
		expect(fromAuthError({ code: 'not_found', message: 'Workspace not found.' }).error.code).toBe('not_found');
		expect(fromAuthError({ code: 'forbidden', message: 'No.' }).error.code).toBe('forbidden');
		expect(fromAuthError({ code: 'database_error', message: 'connection refused at 10.0.0.1' }).error).toEqual({ code: 'internal_error', issues: [], message: INTERNAL_MESSAGE });
	});
});

describe('fromBillingError', () => {
	test('keeps quota_exceeded and its message as a 402', () => {
		const failure = fromBillingError({ code: 'quota_exceeded', message: 'You have no credits left this period.' });
		expect(failure.error).toEqual({ code: 'quota_exceeded', issues: [], message: 'You have no credits left this period.' });
		expect(statusOf(failure)).toBe(402);
	});

	test('hides other billing errors behind internal_error', () => {
		expect(fromBillingError({ code: 'no_subscription', message: 'The account has no plan.' }).error).toEqual({ code: 'internal_error', issues: [], message: INTERNAL_MESSAGE });
		expect(fromBillingError({ code: 'database_error', message: 'connection refused at 10.0.0.1' }).error).toEqual({ code: 'internal_error', issues: [], message: INTERNAL_MESSAGE });
	});
});

describe('fromAiError', () => {
	test('keeps model errors as validation errors and hides internal ones', () => {
		expect(fromAiError({ code: 'unknown_model', message: 'Unknown or inactive model "x".' }).error).toEqual({ code: 'validation_error', issues: [], message: 'Unknown or inactive model "x".' });
		expect(fromAiError({ code: 'database_error', message: 'connection refused' }).error).toEqual({ code: 'internal_error', issues: [], message: INTERNAL_MESSAGE });
	});
});
