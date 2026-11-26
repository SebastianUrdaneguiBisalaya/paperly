/**
 * `@paperly/reports`: the reports of a workspace as the app manages them:
 * create (checks credits and triggers `generate-report`) and list. The
 * generation itself lives in `@paperly/report` and runs only in Trigger.dev.
 * Every function takes the `WorkspaceAccess` granted by `requireWorkspaceAccess`.
 *
 * @example
 * ```ts
 * import { createReport } from '@paperly/reports';
 *
 * const created = await createReport(access.data, { title: 'Q3 review' });
 * if (!created.ok) return fromReportsError(created.error); // quota_exceeded, ...
 * ```
 *
 * @packageDocumentation
 */

export { ReportsError, type ReportsErrorCode, type ReportsFailure, type ReportsResult, type ReportsSuccess } from './errors';
export { createReport, listReports, type ReportStatus, type ReportSummary } from './reports/reports';
export { type CreateReportBody, createReportBodySchema } from './reports/schemas';
