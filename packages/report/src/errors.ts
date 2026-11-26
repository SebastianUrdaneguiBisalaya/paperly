/**
 * Error type and result helpers of the report package.
 *
 * @module
 */

import type { LanguageModelUsage } from 'ai';
import type { z } from 'zod';

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the input is invalid (e.g. no sources).
 * - `invalid_output`: the model answered, but its output is not a valid report.
 * - `provider_error`: the model call itself failed (network, API, rate limit).
 * - `render_error`: the PDF could not be rendered.
 */
export type ReportErrorCode = 'validation_error' | 'invalid_output' | 'provider_error' | 'render_error';

/** Optional details attached to a {@link ReportError}. */
export interface ReportErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one `path: message` entry each. */
	readonly issues?: readonly string[];
	/** Tokens spent by a call that answered but failed validation; record them too. */
	readonly usage?: LanguageModelUsage | null;
}

/** The single error type returned by the report package. */
export class ReportError extends Error {
	override readonly name = 'ReportError';
	/** The error category. */
	readonly code: ReportErrorCode;
	/** Every validation problem found. Empty for other errors. */
	readonly issues: readonly string[];
	/** Tokens spent before the failure, or `null` when unknown or none. */
	readonly usage: LanguageModelUsage | null;

	constructor(code: ReportErrorCode, message: string, options: ReportErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
		this.usage = options.usage ?? null;
	}
}

/** A successful operation carrying its data. */
export interface ReportSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link ReportError}. */
export interface ReportFailure {
	readonly data?: undefined;
	readonly error: ReportError;
	readonly ok: false;
}

/** The outcome of every report operation; errors are returned, never thrown. */
export type ReportResult<T> = ReportSuccess<T> | ReportFailure;

export function success<T>(data: T): ReportSuccess<T> {
	return { data, ok: true };
}

export function failure(code: ReportErrorCode, message: string, options?: ReportErrorOptions): ReportFailure {
	return { error: new ReportError(code, message, options), ok: false };
}

/** One `path: message` entry per Zod issue. */
export function zodIssues(error: z.ZodError): readonly string[] {
	return error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
}
