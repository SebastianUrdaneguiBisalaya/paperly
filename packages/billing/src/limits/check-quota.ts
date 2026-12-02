/**
 * Checks a request against the user's plan, reading the counts it needs.
 * Call it before triggering a task or answering a message.
 *
 * @module
 */

import { db } from '@paperly/database';
import { documents, notAbandoned, workspaces } from '@paperly/database/schema';
import { and, count, eq } from 'drizzle-orm';
import { attempt, type BillingResult, success } from '../errors';
import { isBillingEnabled } from '../plans/enabled';
import { creditBalance } from '../plans/plan';
import { getUsedCredits, getUserPlan } from '../plans/repository';
import { evaluateQuota } from './evaluate';

/** A request to check. */
export type QuotaRequest =
	| { readonly kind: 'create_workspace' }
	/** `workspaceId` must come from `requireWorkspaceAccess`. */
	| { readonly kind: 'upload_document'; readonly sizeBytes: number; readonly workspaceId: string }
	| { readonly kind: 'process_document'; readonly pages: number }
	| { readonly kind: 'ai_request' };

/**
 * Checks whether the user's plan allows a request. With billing off
 * ({@link isBillingEnabled}) every request is allowed without reading anything.
 *
 * @param userId - The session user's id; never from the client.
 * @param request - What the user wants to do.
 * @returns `true`, `quota_exceeded` naming the limit, `no_subscription`, or a `database_error`.
 *
 * @example
 * ```ts
 * const quota = await checkQuota(access.data.userId, { kind: 'upload_document', sizeBytes, workspaceId: access.data.workspaceId });
 * if (!quota.ok) return quota; // nothing is triggered
 * ```
 */
export async function checkQuota(userId: string, request: QuotaRequest): Promise<BillingResult<true>> {
	if (!isBillingEnabled()) return success(true);
	const userPlan = await getUserPlan(userId);
	if (!userPlan.ok) return userPlan;
	const { period, plan } = userPlan.data;

	if (request.kind === 'create_workspace') {
		const owned = await attempt('Could not count workspaces.', () =>
			db
				.select({ total: count() })
				.from(workspaces)
				.where(and(eq(workspaces.ownerId, userId), eq(workspaces.status, 'active')))
		);
		if (!owned.ok) return owned;
		return evaluateQuota(plan, { kind: 'create_workspace', workspaceCount: owned.data[0]?.total ?? 0 });
	}

	const used = await getUsedCredits(userId, period);
	if (!used.ok) return used;
	const creditsRemaining = creditBalance(plan.monthlyCredits, used.data, period).remaining;

	if (request.kind === 'upload_document') {
		// Abandoned uploads (still `uploading` after ABANDONED_UPLOAD_AFTER_MS) do not count.
		const existing = await attempt('Could not count documents.', () =>
			db
				.select({ total: count() })
				.from(documents)
				.where(and(eq(documents.workspaceId, request.workspaceId), notAbandoned()))
		);
		if (!existing.ok) return existing;
		return evaluateQuota(plan, { creditsRemaining, documentCount: existing.data[0]?.total ?? 0, kind: 'upload_document', sizeBytes: request.sizeBytes });
	}
	if (request.kind === 'process_document') return evaluateQuota(plan, { creditsRemaining, kind: 'process_document', pages: request.pages });
	return evaluateQuota(plan, { creditsRemaining, kind: 'ai_request' });
}
