/**
 * `@paperly/api`: the single response contract of the backend, shared with
 * the frontend. Client-safe; the route wrapper lives in `@paperly/api/server`.
 *
 * @example
 * ```ts
 * import type { ApiResponse } from '@paperly/api';
 *
 * const body: ApiResponse<Me> = await (await fetch('/api/me')).json();
 * if (!body.ok) console.error(body.error.code, body.error.issues);
 * ```
 *
 * @packageDocumentation
 */

export {
	fromAiError,
	fromAuthError,
	fromBillingError,
	fromChatError,
	fromDocumentError,
	fromProfileError,
	fromReportsError,
	fromWaitlistError,
	fromWorkspaceError,
	fromZodError,
	INTERNAL_MESSAGE,
} from './envelope/convert';
export {
	API_ERROR_CODES,
	API_ERROR_STATUS,
	type ApiError,
	type ApiErrorCode,
	type ApiFailure,
	type ApiResponse,
	type ApiSuccess,
	apiFailure,
	apiSuccess,
	statusOf,
} from './envelope/envelope';
