/**
 * Converts errors from Zod and from other packages into {@link ApiFailure}s.
 * Only type imports from other packages, so this module stays client-safe.
 *
 * @module
 */

import type { AuthError, AuthErrorCode } from '@paperly/auth';
import type { BillingError, BillingErrorCode } from '@paperly/billing';
import type { StorageError, StorageErrorCode } from '@paperly/storage';
import type { z } from 'zod';
import { type ApiErrorCode, type ApiFailure, apiFailure } from './envelope';

type ZodIssue = z.ZodError['issues'][number];

/**
 * Turns a Zod error into a `validation_error` whose `issues` are
 * `path: message` entries. For unions, only the closest branch is reported.
 *
 * @param error - The Zod error.
 * @param message - The summary. Defaults to `Invalid request.`.
 */
export function fromZodError(error: z.ZodError, message = 'Invalid request.'): ApiFailure {
	return apiFailure('validation_error', message, describeIssues(error.issues, []));
}

const AUTH_CODES: Readonly<Record<AuthErrorCode, ApiErrorCode>> = {
	database_error: 'internal_error',
	forbidden: 'forbidden',
	not_found: 'not_found',
	unauthorized: 'unauthorized',
};

/**
 * Turns an `AuthError` from `@paperly/auth` into an {@link ApiFailure}.
 * Database failures become a generic `internal_error`, never leaking details.
 *
 * @param error - The auth error.
 */
export function fromAuthError(error: Pick<AuthError, 'code' | 'message'>): ApiFailure {
	const code = AUTH_CODES[error.code];
	return apiFailure(code, code === 'internal_error' ? INTERNAL_MESSAGE : error.message);
}

const BILLING_CODES: Readonly<Record<BillingErrorCode, ApiErrorCode>> = {
	database_error: 'internal_error',
	no_subscription: 'internal_error',
	quota_exceeded: 'quota_exceeded',
};

/**
 * Turns a `BillingError` from `@paperly/billing` into an {@link ApiFailure}.
 * `quota_exceeded` keeps its message; every other code becomes a generic
 * `internal_error`, never leaking details.
 *
 * @param error - The billing error.
 */
export function fromBillingError(error: Pick<BillingError, 'code' | 'message'>): ApiFailure {
	const code = BILLING_CODES[error.code];
	return apiFailure(code, code === 'internal_error' ? INTERNAL_MESSAGE : error.message);
}

const STORAGE_CODES: Readonly<Record<StorageErrorCode, ApiErrorCode>> = {
	invalid_configuration: 'internal_error',
	not_found: 'not_found',
	rate_limited: 'rate_limited',
	transport_error: 'internal_error',
	unauthorized: 'internal_error',
	validation_error: 'validation_error',
};

/**
 * Turns a `StorageError` from `@paperly/storage` into an {@link ApiFailure}.
 * Validation errors keep their message and issues; configuration, credential
 * and transport failures become a generic `internal_error`, never leaking details.
 *
 * @param error - The storage error.
 */
export function fromStorageError(error: Pick<StorageError, 'code' | 'issues' | 'message'>): ApiFailure {
	const code = STORAGE_CODES[error.code];
	if (code === 'internal_error') return apiFailure(code, INTERNAL_MESSAGE);
	return apiFailure(code, error.message, code === 'validation_error' ? error.issues : []);
}

/** The message of every `internal_error`. */
export const INTERNAL_MESSAGE = 'Something went wrong. Please try again.';

function describeIssues(issues: readonly ZodIssue[], parentPath: readonly PropertyKey[]): string[] {
	return issues.flatMap(issue => {
		const path = [...parentPath, ...issue.path];
		if (issue.code === 'invalid_union' && issue.errors.length > 0) {
			const closest = issue.errors.reduce((best, branch) => (branch.length < best.length ? branch : best));
			return describeIssues(closest, path);
		}
		return [path.length > 0 ? `${path.map(String).join('.')}: ${issue.message}` : issue.message];
	});
}
