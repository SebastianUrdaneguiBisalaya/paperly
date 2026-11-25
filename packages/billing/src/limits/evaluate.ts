/**
 * Plan limit evaluation, as a pure function over the plan and the counts the
 * request needs.
 *
 * @module
 */

import { type BillingResult, failure, type QuotaLimit, success } from '../errors';
import type { PlanLimits } from '../plans/plan';

/** A request to evaluate, with the current counts it is checked against. */
export type QuotaCheck =
	/** Creating a workspace; `workspaceCount` is the workspaces the user owns. */
	| { readonly kind: 'create_workspace'; readonly workspaceCount: number }
	/** Uploading a file; `documentCount` is the documents already in the workspace. */
	| { readonly creditsRemaining: number; readonly documentCount: number; readonly kind: 'upload_document'; readonly sizeBytes: number }
	/** Processing a document whose page (unit) count is known. */
	| { readonly creditsRemaining: number; readonly kind: 'process_document'; readonly pages: number }
	/** Any other AI request, e.g. a chat message or a report. */
	| { readonly creditsRemaining: number; readonly kind: 'ai_request' };

/**
 * Checks a request against the plan limits. Credits only need to be left:
 * the cost of an AI call is known after it runs, so the last call of a
 * period may go slightly over.
 *
 * @param limits - The user's plan.
 * @param check - The request and its counts.
 * @returns `true`, or `quota_exceeded` naming the limit.
 *
 * @example
 * ```ts
 * evaluateQuota(plan, { creditsRemaining: 12, documentCount: 10, kind: 'upload_document', sizeBytes: 1024 });
 * // { ok: false, error: BillingError { code: 'quota_exceeded', limit: 'documents' } } on a 10-document plan
 * ```
 */
export function evaluateQuota(limits: PlanLimits, check: QuotaCheck): BillingResult<true> {
	switch (check.kind) {
		case 'create_workspace':
			if (check.workspaceCount >= limits.maxWorkspaces) return exceeded('workspaces', `Your plan allows ${limits.maxWorkspaces} workspace(s).`);
			return success(true);
		case 'upload_document':
			if (check.sizeBytes > limits.maxBytesPerFile) return exceeded('bytes_per_file', `Your plan allows files up to ${formatMegabytes(limits.maxBytesPerFile)}.`);
			if (check.documentCount >= limits.maxDocuments) return exceeded('documents', `Your plan allows ${limits.maxDocuments} document(s) per workspace.`);
			return credits(check.creditsRemaining);
		case 'process_document':
			if (check.pages > limits.maxPagesPerDocument) return exceeded('pages_per_document', `Your plan allows ${limits.maxPagesPerDocument} page(s) per document.`);
			return credits(check.creditsRemaining);
		case 'ai_request':
			return credits(check.creditsRemaining);
	}
}

function credits(remaining: number): BillingResult<true> {
	return remaining > 0 ? success(true) : exceeded('credits', 'You have no credits left this period.');
}

function exceeded(limit: QuotaLimit, message: string): BillingResult<true> {
	return failure('quota_exceeded', message, { limit });
}

function formatMegabytes(bytes: number): string {
	return `${Number((bytes / 1024 / 1024).toFixed(1))} MB`;
}
