/**
 * The single response contract of the backend, shared with the frontend.
 *
 * @module
 */

/**
 * Machine-readable error categories, each with a fixed HTTP status
 * ({@link API_ERROR_STATUS}).
 */
export const API_ERROR_CODES = ['validation_error', 'unauthorized', 'forbidden', 'not_found', 'conflict', 'quota_exceeded', 'rate_limited', 'internal_error'] as const;

/** A machine-readable error category. */
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

/** The HTTP status sent for each {@link ApiErrorCode}. */
export const API_ERROR_STATUS: Readonly<Record<ApiErrorCode, number>> = {
	/** The resource changed since the client read it; reload and retry. */
	conflict: 409,
	forbidden: 403,
	internal_error: 500,
	not_found: 404,
	quota_exceeded: 402,
	rate_limited: 429,
	unauthorized: 401,
	validation_error: 422,
};

/** The error carried by a failed {@link ApiResponse}. */
export interface ApiError {
	readonly code: ApiErrorCode;
	/** Every validation problem as `path: message`; empty for other errors. */
	readonly issues: readonly string[];
	/** A human-readable description, safe to show to the user. */
	readonly message: string;
}

/** A successful response. */
export interface ApiSuccess<T> {
	readonly data: T;
	readonly ok: true;
}

/** A failed response. */
export interface ApiFailure {
	readonly error: ApiError;
	readonly ok: false;
}

/**
 * The body of every backend response.
 *
 * @example
 * ```ts
 * const body: ApiResponse<Workspace[]> = await (await fetch('/api/workspaces')).json();
 * if (!body.ok) return toast(body.error.message);
 * render(body.data);
 * ```
 */
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/** Wraps data in a successful {@link ApiResponse}. */
export function apiSuccess<T>(data: T): ApiSuccess<T> {
	return { data, ok: true };
}

/** Builds a failed {@link ApiResponse}. */
export function apiFailure(code: ApiErrorCode, message: string, issues: readonly string[] = []): ApiFailure {
	return { error: { code, issues, message }, ok: false };
}

/** The HTTP status of a response: 200 on success, the code's status on failure. */
export function statusOf<T>(response: ApiResponse<T>): number {
	return response.ok ? 200 : API_ERROR_STATUS[response.error.code];
}
