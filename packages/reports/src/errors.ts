/**
 * Error type and result helpers of the reports package.
 *
 * @module
 */

import type { BillingError } from '@paperly/billing';
import type { DocumentError } from '@paperly/documents';
import type { ReportBlocksError } from '@paperly/report-blocks';
import type { StorageError } from '@paperly/storage';

/**
 * Machine-readable error categories:
 *
 * - `not_found`: the report or version does not exist in the workspace, or the PDF was not exported yet.
 * - `conflict`: the change was made on a version that is no longer the current one; reload the report.
 * - `invalid_operations`: the operations cannot be applied to the report (see {@link ReportsError.issues}).
 * - `quota_exceeded`: the user has no credits left this period.
 * - `billing_error`: the plan could not be read (e.g. the account has no subscription).
 * - `database_error`: the database query failed.
 * - `storage_error`: S3 failed.
 * - `task_error`: a Trigger.dev task could not be triggered.
 */
export type ReportsErrorCode = 'not_found' | 'conflict' | 'invalid_operations' | 'quota_exceeded' | 'billing_error' | 'database_error' | 'storage_error' | 'task_error';

/** Optional details attached to a {@link ReportsError}. */
export interface ReportsErrorOptions {
	readonly cause?: Error;
	readonly issues?: readonly string[];
}

/** The single error type returned by the reports package. */
export class ReportsError extends Error {
	override readonly name = 'ReportsError';
	/** The error category. */
	readonly code: ReportsErrorCode;
	/** Every problem of `invalid_operations`; empty otherwise. */
	readonly issues: readonly string[];

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description; safe to show for every code except the `*_error` ones.
	 * @param options - The underlying error and issues, if any.
	 */
	constructor(code: ReportsErrorCode, message: string, options: ReportsErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** A successful operation carrying its data. */
export interface ReportsSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link ReportsError}. */
export interface ReportsFailure {
	readonly data?: undefined;
	readonly error: ReportsError;
	readonly ok: false;
}

/** The outcome of every reports operation; errors are returned, never thrown. */
export type ReportsResult<T> = ReportsSuccess<T> | ReportsFailure;

export function success<T>(data: T): ReportsSuccess<T> {
	return { data, ok: true };
}

export function failure(code: ReportsErrorCode, message: string, options?: ReportsErrorOptions): ReportsFailure {
	return { error: new ReportsError(code, message, options), ok: false };
}

/** Keeps a `quota_exceeded` from billing; any other billing failure is a `billing_error`. */
export function fromBilling(error: BillingError): ReportsFailure {
	return failure(error.code === 'quota_exceeded' ? 'quota_exceeded' : 'billing_error', error.message, { cause: error });
}

/** Operations the report rejects become `invalid_operations`, keeping the core message and issues. */
export function fromReportBlocks(error: ReportBlocksError): ReportsFailure {
	return failure('invalid_operations', error.message, { cause: error, issues: error.issues.length > 0 ? error.issues : [error.message] });
}

/** Keeps a `not_found` document; any other documents failure is a `database_error`. */
export function fromDocuments(error: DocumentError): ReportsFailure {
	return failure(error.code === 'not_found' ? 'not_found' : 'database_error', error.message, { cause: error });
}

/** Any S3 failure is a `storage_error`. */
export function fromStorage(error: StorageError): ReportsFailure {
	return failure('storage_error', error.message, { cause: error });
}

/** Runs a database or Trigger.dev call, returning any thrown exception as an error of the given code. */
export async function attempt<T>(code: 'database_error' | 'task_error', message: string, operation: () => Promise<T>): Promise<ReportsResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(code, message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) });
	}
}
