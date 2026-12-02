/**
 * `@paperly/billing`: the user's plan and billing period, plan limit checks
 * and credit usage. Limits are read from the `plans` row, so adding a plan is
 * inserting a row.
 *
 * @example
 * ```ts
 * import { checkQuota, recordUsage } from '@paperly/billing';
 *
 * const quota = await checkQuota(userId, { kind: 'ai_request' });
 * if (!quota.ok) return quota; // quota_exceeded: nothing is triggered
 * // ...call the model, then:
 * await recordUsage({ cost, feature: 'chat', provider, userId, workspaceId });
 * ```
 *
 * @packageDocumentation
 */

export { BillingError, type BillingErrorCode, type BillingFailure, type BillingResult, type BillingSuccess, type QuotaLimit } from './errors';
export { checkQuota, type QuotaRequest } from './limits/check-quota';
export { evaluateQuota, type QuotaCheck } from './limits/evaluate';
export { type BillingEnvironment, isBillingEnabled } from './plans/enabled';
export { type BillingPeriod, type CreditBalance, creditBalance, type Plan, type PlanLimits, periodAt } from './plans/plan';
export { type BillingSummary, getBillingSummary, getCreditBalance, getUsedCredits, getUserPlan, type UserPlan } from './plans/repository';
export { renewEndedPeriods } from './renewal/renew-periods';
export { recordUsage, type UsageFeature, type UsageRecord } from './usage/record-usage';
export { type CreditsByFeature, type DailyUsageRow, summarizeUsage, USAGE_FEATURES, type UsageDay, type UsageSummary } from './usage/summarize';
export { getUsage, type Usage, type UsageEvent, type UsageQuery, usageQuerySchema } from './usage/usage';
