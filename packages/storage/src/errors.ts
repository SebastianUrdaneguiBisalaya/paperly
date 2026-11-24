/**
 * Error type and result helpers used across the storage package.
 *
 * @module
 */

import type { z } from 'zod';
import type { StorageFailure, StorageSuccess } from './types';

/** A single issue reported by Zod. */
type ZodIssue = z.ZodError['issues'][number];

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the request is invalid (bad key, disallowed content type, size over the limit...).
 * - `invalid_configuration`: the storage configuration is missing or invalid (e.g. no bucket).
 * - `unauthorized`: AWS rejected the credentials or denied access.
 * - `rate_limited`: S3 throttled the request; retry later.
 * - `not_found`: the object or bucket does not exist.
 * - `transport_error`: any other AWS or network failure.
 */
export type StorageErrorCode = 'validation_error' | 'invalid_configuration' | 'unauthorized' | 'rate_limited' | 'not_found' | 'transport_error';

/** Optional details attached to a {@link StorageError}. */
export interface StorageErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: unknown;
	/** Every validation problem found, one human-readable entry each. */
	readonly issues?: readonly string[];
	/** The HTTP status code returned by S3, if any. */
	readonly statusCode?: number | null;
}

/**
 * The single error type produced by the storage package.
 *
 * @example
 * ```ts
 * const result = await storage.createUpload(request);
 * if (!result.ok && result.error.code === 'validation_error') {
 * 	console.error(result.error.issues);
 * }
 * ```
 */
export class StorageError extends Error {
	override readonly name = 'StorageError';
	/** The error category. */
	readonly code: StorageErrorCode;
	/** Every validation problem found. Empty for non-validation errors. */
	readonly issues: readonly string[];
	/** S3's HTTP status code, or `null` when unavailable. */
	readonly statusCode: number | null;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: StorageErrorCode, message: string, options: StorageErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
		this.statusCode = options.statusCode ?? null;
	}
}

/**
 * Wraps a value in a successful {@link StorageResult}.
 *
 * @param data - The operation's output.
 */
export function success<T>(data: T): StorageSuccess<T> {
	return { data, ok: true };
}

/**
 * Wraps an error in a failed {@link StorageResult}.
 *
 * @param error - The error describing the failure.
 */
export function failure(error: StorageError): StorageFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod validation error into a {@link StorageError}, turning every issue
 * into a readable `path: message` entry. For unions, only the issues of the
 * closest matching branch are reported.
 *
 * @param code - The error category.
 * @param message - A human-readable summary.
 * @param error - The Zod error to convert.
 */
export function fromZodError(code: StorageErrorCode, message: string, error: z.ZodError): StorageError {
	return new StorageError(code, message, { cause: error, issues: describeIssues(error.issues, []) });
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
