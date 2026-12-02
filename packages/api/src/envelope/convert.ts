/**
 * Converts errors from Zod and from other packages into {@link ApiFailure}s.
 * Only type imports from other packages, so this module stays client-safe.
 *
 * @module
 */

import type { AiError, AiErrorCode } from '@paperly/ai';
import type { AuthError, AuthErrorCode } from '@paperly/auth';
import type { BillingError, BillingErrorCode } from '@paperly/billing';
import type { ChatError, ChatErrorCode } from '@paperly/chat';
import type { DocumentError, DocumentErrorCode } from '@paperly/documents';
import type { ProfileError, ProfileErrorCode } from '@paperly/profiles';
import type { ReportsError, ReportsErrorCode } from '@paperly/reports';
import type { WaitlistError, WaitlistErrorCode } from '@paperly/waitlist';
import type { WorkspaceError, WorkspaceErrorCode } from '@paperly/workspaces';
import type { z } from 'zod';
import { type ApiErrorCode, type ApiFailure, apiFailure } from './envelope';

type ZodIssue = z.ZodError['issues'][number];

/**
 * Turns a Zod error into a `validation_error` whose `issues` are
 * `path: message` entries. For unions, only the closest branch is reported.
 *
 * @param error - The Zod error.
 * @param message - The summary. Defaults to `Invalid request.`.
 */
export function fromZodError(error: z.ZodError, message = 'Invalid request.'): ApiFailure {
	return apiFailure('validation_error', message, describeIssues(error.issues, []));
}

const AUTH_CODES: Readonly<Record<AuthErrorCode, ApiErrorCode>> = {
	database_error: 'internal_error',
	email_error: 'internal_error',
	forbidden: 'forbidden',
	invalid_code: 'validation_error',
	not_found: 'not_found',
	unauthorized: 'unauthorized',
};

/**
 * Turns an `AuthError` from `@paperly/auth` into an {@link ApiFailure}.
 * Database failures become a generic `internal_error`, never leaking details.
 *
 * @param error - The auth error.
 */
export function fromAuthError(error: Pick<AuthError, 'code' | 'message'>): ApiFailure {
	const code = AUTH_CODES[error.code];
	return apiFailure(code, code === 'internal_error' ? INTERNAL_MESSAGE : error.message);
}

const BILLING_CODES: Readonly<Record<BillingErrorCode, ApiErrorCode>> = {
	database_error: 'internal_error',
	no_subscription: 'internal_error',
	quota_exceeded: 'quota_exceeded',
};

/**
 * Turns a `BillingError` from `@paperly/billing` into an {@link ApiFailure}.
 * `quota_exceeded` keeps its message; every other code becomes a generic
 * `internal_error`, never leaking details.
 *
 * @param error - The billing error.
 */
export function fromBillingError(error: Pick<BillingError, 'code' | 'message'>): ApiFailure {
	const code = BILLING_CODES[error.code];
	return apiFailure(code, code === 'internal_error' ? INTERNAL_MESSAGE : error.message);
}

const AI_CODES: Readonly<Record<AiErrorCode, ApiErrorCode>> = {
	database_error: 'internal_error',
	invalid_configuration: 'internal_error',
	invalid_usage: 'internal_error',
	unknown_model: 'validation_error',
	unsupported_capability: 'validation_error',
};

/**
 * Turns an `AiError` from `@paperly/ai` into an {@link ApiFailure}. A model
 * that is unknown or cannot chat is a `validation_error` with its message;
 * every other code becomes a generic `internal_error`, never leaking details.
 *
 * @param error - The AI error.
 */
export function fromAiError(error: Pick<AiError, 'code' | 'message'>): ApiFailure {
	const code = AI_CODES[error.code];
	if (code === 'internal_error') console.error(`[api] ${error.message}`);
	return apiFailure(code, code === 'internal_error' ? INTERNAL_MESSAGE : error.message);
}

const WORKSPACE_CODES: Readonly<Record<WorkspaceErrorCode, ApiErrorCode>> = {
	billing_error: 'internal_error',
	database_error: 'internal_error',
	not_found: 'not_found',
	quota_exceeded: 'quota_exceeded',
	task_error: 'internal_error',
};

/**
 * Turns a `WorkspaceError` from `@paperly/workspaces` into an {@link ApiFailure}.
 * Internal failures are logged with their cause and sent as a generic
 * `internal_error`, never leaking details.
 *
 * @param error - The workspace error.
 */
export function fromWorkspaceError(error: Pick<WorkspaceError, 'cause' | 'code' | 'message'>): ApiFailure {
	return toFailure(WORKSPACE_CODES[error.code], error);
}

const DOCUMENT_CODES: Readonly<Record<DocumentErrorCode, ApiErrorCode>> = {
	billing_error: 'internal_error',
	database_error: 'internal_error',
	invalid_upload: 'validation_error',
	not_found: 'not_found',
	not_retryable: 'conflict',
	quota_exceeded: 'quota_exceeded',
	storage_error: 'internal_error',
	task_error: 'internal_error',
	upload_missing: 'validation_error',
};

/**
 * Turns a `DocumentError` from `@paperly/documents` into an {@link ApiFailure}.
 * `invalid_upload` keeps its issues. Internal failures are logged with their
 * cause and sent as a generic `internal_error`, never leaking details.
 *
 * @param error - The document error.
 */
export function fromDocumentError(error: Pick<DocumentError, 'cause' | 'code' | 'issues' | 'message'>): ApiFailure {
	return toFailure(DOCUMENT_CODES[error.code], error, error.issues);
}

const CHAT_CODES: Readonly<Record<ChatErrorCode, ApiErrorCode>> = {
	ai_error: 'internal_error',
	billing_error: 'internal_error',
	conflict: 'conflict',
	database_error: 'internal_error',
	not_found: 'not_found',
	quota_exceeded: 'quota_exceeded',
	storage_error: 'internal_error',
};

/**
 * Turns a `ChatError` from `@paperly/chat` into an {@link ApiFailure}.
 * Internal failures are logged with their cause and sent as a generic
 * `internal_error`, never leaking details.
 *
 * @param error - The chat error.
 */
export function fromChatError(error: Pick<ChatError, 'cause' | 'code' | 'message'>): ApiFailure {
	return toFailure(CHAT_CODES[error.code], error);
}

const REPORTS_CODES: Readonly<Record<ReportsErrorCode, ApiErrorCode>> = {
	billing_error: 'internal_error',
	conflict: 'conflict',
	database_error: 'internal_error',
	invalid_operations: 'validation_error',
	not_found: 'not_found',
	quota_exceeded: 'quota_exceeded',
	storage_error: 'internal_error',
	task_error: 'internal_error',
};

/**
 * Turns a `ReportsError` from `@paperly/reports` into an {@link ApiFailure}.
 * `conflict` (409) tells the client to reload; `invalid_operations` keeps its
 * issues. Internal failures are logged with their cause and sent as a generic
 * `internal_error`, never leaking details.
 *
 * @param error - The reports error.
 */
export function fromReportsError(error: Pick<ReportsError, 'cause' | 'code' | 'issues' | 'message'>): ApiFailure {
	return toFailure(REPORTS_CODES[error.code], error, error.issues);
}

const PROFILE_CODES: Readonly<Record<ProfileErrorCode, ApiErrorCode>> = {
	already_completed: 'conflict',
	avatar_locked: 'forbidden',
	database_error: 'internal_error',
	email_error: 'internal_error',
	invalid_code: 'validation_error',
	not_found: 'not_found',
	storage_error: 'internal_error',
	upload_missing: 'validation_error',
	workspace_error: 'internal_error',
};

/**
 * Turns a `ProfileError` from `@paperly/profiles` into an {@link ApiFailure}.
 * `already_completed` (409) means the onboarding cannot be answered again.
 * Internal failures are logged with their cause and sent as a generic
 * `internal_error`, never leaking details.
 *
 * @param error - The profile error.
 */
export function fromProfileError(error: Pick<ProfileError, 'cause' | 'code' | 'message'>): ApiFailure {
	return toFailure(PROFILE_CODES[error.code], error);
}

const WAITLIST_CODES: Readonly<Record<WaitlistErrorCode, ApiErrorCode>> = {
	invalid_configuration: 'internal_error',
	rate_limited: 'rate_limited',
	rejected: 'validation_error',
	waitlister_error: 'internal_error',
};

/**
 * Turns a `WaitlistError` from `@paperly/waitlist` into an {@link ApiFailure}.
 * `rejected` (400) keeps Waitlister's message; configuration and Waitlister
 * failures are logged and sent as a generic `internal_error`.
 *
 * @param error - The waitlist error.
 */
export function fromWaitlistError(error: Pick<WaitlistError, 'cause' | 'code' | 'message'>): ApiFailure {
	return toFailure(WAITLIST_CODES[error.code], error);
}

/** Builds the failure of a mapped code, logging internal errors instead of sending them. */
function toFailure(code: ApiErrorCode, error: Pick<Error, 'cause' | 'message'>, issues: readonly string[] = []): ApiFailure {
	if (code !== 'internal_error') return apiFailure(code, error.message, issues);
	console.error(`[api] ${error.message}`, error.cause);
	return apiFailure(code, INTERNAL_MESSAGE);
}

/** The message of every `internal_error`. */
export const INTERNAL_MESSAGE = 'Something went wrong. Please try again.';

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
