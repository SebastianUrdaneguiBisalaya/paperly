/**
 * Error type and result helpers of the reports package.
 *
 * @module
 */

import type { BillingError } from '@paperly/billing';

/**
 * Machine-readable error categories:
 *
 * - `quota_exceeded`: the user has no credits left this period.
 * - `billing_error`: the plan could not be read (e.g. the account has no subscription).
 * - `database_error`: the database query failed.
 * - `task_error`: a Trigger.dev task could not be triggered.
 */
export type ReportsErrorCode = 'quota_exceeded' | 'billing_error' | 'database_error' | 'task_error';

/** The single error type returned by the reports package. */
export class ReportsError extends Error {
	override readonly name = 'ReportsError';
	/** The error category. */
	readonly code: ReportsErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description; safe to show for `quota_exceeded`.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: ReportsErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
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

export function failure(code: ReportsErrorCode, message: string, cause?: Error): ReportsFailure {
	return { error: new ReportsError(code, message, cause), ok: false };
}

/** Keeps a `quota_exceeded` from billing; any other billing failure is a `billing_error`. */
export function fromBilling(error: BillingError): ReportsFailure {
	return failure(error.code === 'quota_exceeded' ? 'quota_exceeded' : 'billing_error', error.message, error);
}

/** Runs a database or Trigger.dev call, returning any thrown exception as an error of the given code. */
export async function attempt<T>(code: 'database_error' | 'task_error', message: string, operation: () => Promise<T>): Promise<ReportsResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(code, message, thrown instanceof Error ? thrown : new Error(message, { cause: thrown }));
	}
}
