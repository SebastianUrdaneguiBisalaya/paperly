/**
 * Error type and result helpers used across the mailing package.
 *
 * @module
 */

import type { z } from 'zod';
import type { MailingFailure, MailingSuccess } from './types';

/** A single issue reported by Zod. */
type ZodIssue = z.ZodError['issues'][number];

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the message is invalid (bad address, missing body, limits exceeded...).
 * - `invalid_configuration`: the mailer configuration is missing or invalid (e.g. no API key).
 * - `unauthorized`: the provider rejected the credentials.
 * - `rate_limited`: too many requests; retry later.
 * - `quota_exceeded`: the daily or monthly sending quota is exhausted.
 * - `not_found`: the referenced resource (e.g. a scheduled email) does not exist.
 * - `transport_error`: any other provider or network failure.
 */
export type MailingErrorCode = 'validation_error' | 'invalid_configuration' | 'unauthorized' | 'rate_limited' | 'quota_exceeded' | 'not_found' | 'transport_error';

/** Optional details attached to a {@link MailingError}. */
export interface MailingErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: unknown;
	/** Every validation problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
	/** The name of the provider that produced the error. */
	readonly provider?: string;
	/** The HTTP status code returned by the provider, if any. */
	readonly statusCode?: number | null;
}

/**
 * The single error type produced by the mailing package.
 *
 * @example
 * ```ts
 * const result = await mailer.send(message);
 * if (!result.ok && result.error.code === 'validation_error') {
 * 	console.error(result.error.issues);
 * }
 * ```
 */
export class MailingError extends Error {
	override readonly name = 'MailingError';
	/** The error category. */
	readonly code: MailingErrorCode;
	/** Every validation problem found. Empty for non-validation errors. */
	readonly issues: readonly string[];
	/** The provider that produced the error, or `null` when raised before delivery. */
	readonly provider: string | null;
	/** The provider's HTTP status code, or `null` when unavailable. */
	readonly statusCode: number | null;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: MailingErrorCode, message: string, options: MailingErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
		this.provider = options.provider ?? null;
		this.statusCode = options.statusCode ?? null;
	}
}

/**
 * Wraps a value in a successful {@link MailingResult}.
 *
 * @param data - The operation's output.
 */
export function success<T>(data: T): MailingSuccess<T> {
	return { data, ok: true };
}

/**
 * Wraps an error in a failed {@link MailingResult}.
 *
 * @param error - The error describing the failure.
 */
export function failure(error: MailingError): MailingFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod validation error into a {@link MailingError}, turning every issue
 * into a readable `path: message` entry. For unions, only the issues of the
 * closest matching branch are reported.
 *
 * @param code - The error category.
 * @param message - A human-readable summary.
 * @param error - The Zod error to convert.
 */
export function fromZodError(code: MailingErrorCode, message: string, error: z.ZodError): MailingError {
	return new MailingError(code, message, { cause: error, issues: describeIssues(error.issues, []) });
}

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
