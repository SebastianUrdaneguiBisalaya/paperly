/**
 * Error type and result helpers of the workspaces package.
 *
 * @module
 */

import type { BillingError } from '@paperly/billing';

/**
 * Machine-readable error categories:
 *
 * - `quota_exceeded`: the plan does not allow another workspace.
 * - `not_found`: the workspace does not exist or is being deleted.
 * - `billing_error`: the plan could not be read (e.g. the account has no subscription).
 * - `database_error`: the database query failed.
 * - `task_error`: a Trigger.dev task could not be triggered.
 */
export type WorkspaceErrorCode = 'quota_exceeded' | 'not_found' | 'billing_error' | 'database_error' | 'task_error';

/** The single error type returned by the workspaces package. */
export class WorkspaceError extends Error {
	override readonly name = 'WorkspaceError';
	/** The error category. */
	readonly code: WorkspaceErrorCode;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description; safe to show for `quota_exceeded` and `not_found`.
	 * @param cause - The underlying error, if any.
	 */
	constructor(code: WorkspaceErrorCode, message: string, cause?: Error) {
		super(message, { cause });
		this.code = code;
	}
}

/** A successful operation carrying its data. */
export interface WorkspaceSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link WorkspaceError}. */
export interface WorkspaceFailure {
	readonly data?: undefined;
	readonly error: WorkspaceError;
	readonly ok: false;
}

/** The outcome of every workspaces operation; errors are returned, never thrown. */
export type WorkspaceResult<T> = WorkspaceSuccess<T> | WorkspaceFailure;

export function success<T>(data: T): WorkspaceSuccess<T> {
	return { data, ok: true };
}

export function failure(code: WorkspaceErrorCode, message: string, cause?: Error): WorkspaceFailure {
	return { error: new WorkspaceError(code, message, cause), ok: false };
}

/** Keeps a `quota_exceeded` from billing; any other billing failure is a `billing_error`. */
export function fromBilling(error: BillingError): WorkspaceFailure {
	return error.code === 'quota_exceeded' ? failure('quota_exceeded', error.message, error) : failure('billing_error', error.message, error);
}

/**
 * Runs a database or Trigger.dev call, returning any thrown exception as an
 * error of the given code.
 */
export async function attempt<T>(code: 'database_error' | 'task_error', message: string, operation: () => Promise<T>): Promise<WorkspaceResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(code, message, thrown instanceof Error ? thrown : new Error(message, { cause: thrown }));
	}
}
