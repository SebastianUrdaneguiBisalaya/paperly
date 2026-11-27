/**
 * The typed error of every client request.
 *
 * @module
 */

import type { ApiErrorCode } from '@paperly/api';

/**
 * Why a request failed: an envelope error code, `network_error` when the
 * request could not be sent, `invalid_response` when the body is not the
 * expected envelope, or `timeout` when waiting for a background run took too long.
 */
export type ClientErrorCode = ApiErrorCode | 'invalid_response' | 'network_error' | 'timeout';

/** A failed request, with the envelope's code, message and issues. */
export class ClientError extends Error {
	override readonly name = 'ClientError';
	readonly code: ClientErrorCode;
	/** Every validation problem as `path: message`; empty for other errors. */
	readonly issues: readonly string[];

	constructor(code: ClientErrorCode, message: string, issues: readonly string[] = [], options?: ErrorOptions) {
		super(message, options);
		this.code = code;
		this.issues = issues;
	}
}

declare module '@tanstack/react-query' {
	/** Queries and mutations of this package fail with a {@link ClientError}. */
	interface Register {
		defaultError: ClientError;
	}
}
