/**
 * Error type and result helpers of the billing package.
 *
 * @module
 */

/**
 * Machine-readable error categories:
 *
 * - `quota_exceeded`: the request would go over a plan limit (see {@link BillingError.limit}).
 * - `no_subscription`: the user has no subscription (the account was not provisioned).
 * - `database_error`: the database query failed.
 */
export type BillingErrorCode = 'quota_exceeded' | 'no_subscription' | 'database_error';

/** The plan limit a `quota_exceeded` error refers to. */
export type QuotaLimit = 'workspaces' | 'documents' | 'pages_per_document' | 'bytes_per_file' | 'credits';

/** The single error type returned by the billing package. */
export class BillingError extends Error {
	override readonly name = 'BillingError';
	/** The error category. */
	readonly code: BillingErrorCode;
	/** The exceeded limit; set only for `quota_exceeded`. */
	readonly limit?: QuotaLimit;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description, safe to show to the user.
	 * @param options - The exceeded limit and the underlying error, if any.
	 */
	constructor(code: BillingErrorCode, message: string, options: { readonly cause?: Error; readonly limit?: QuotaLimit } = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.limit = options.limit;
	}
}

/** A successful operation carrying its data. */
export interface BillingSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link BillingError}. */
export interface BillingFailure {
	readonly data?: undefined;
	readonly error: BillingError;
	readonly ok: false;
}

/** The outcome of every billing operation; errors are returned, never thrown. */
export type BillingResult<T> = BillingSuccess<T> | BillingFailure;

export function success<T>(data: T): BillingSuccess<T> {
	return { data, ok: true };
}

export function failure(code: BillingErrorCode, message: string, options?: { readonly cause?: Error; readonly limit?: QuotaLimit }): BillingFailure {
	return { error: new BillingError(code, message, options), ok: false };
}

/** Runs a database call, returning any thrown exception as a `database_error`. */
export async function attempt<T>(message: string, operation: () => Promise<T>): Promise<BillingResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure('database_error', message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) });
	}
}
