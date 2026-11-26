/**
 * `@paperly/reports`: the reports of a workspace as the app manages them:
 * create (checks credits and triggers `generate-report`), list, and their
 * versions (commit with conflict check, restore, read and PDF export) and AI
 * revisions (request, accept, reject). The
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

export { ReportsError, type ReportsErrorCode, type ReportsErrorOptions, type ReportsFailure, type ReportsResult, type ReportsSuccess } from './errors';
export { type CreatedReport, createReport, deleteReport, getReport, listReports, type ReportStatus, type ReportSummary, renameReport } from './reports/reports';
export {
	type CreateReportBody,
	createReportBodySchema,
	type ListReportsQuery,
	listReportsQuerySchema,
	MAX_REPORT_QUERY_LENGTH,
	MAX_REPORT_TITLE_LENGTH,
	type RenameReportBody,
	renameReportBodySchema,
} from './reports/schemas';
export { acceptRevision, getPendingRevision, type PendingRevision, type RevisionInput, type RevisionSource, rejectRevision, requestRevision, type StartedRevision } from './revisions/revisions';
export { MAX_INSTRUCTION_CHARS, MAX_SELECTED_BLOCKS, type RequestRevisionBody, requestRevisionBodySchema, revisionParamsSchema } from './revisions/schemas';
export { type CurrentVersion, type PlannedVersion, planCommit } from './versions/plan-commit';
export { type CommitBody, commitBodySchema, type ListVersionsQuery, listVersionsQuerySchema, reportParamsSchema, versionCursorSchema, versionParamsSchema } from './versions/schemas';
export {
	commitOperations,
	exportVersionPdf,
	getVersion,
	getVersionPdfUrl,
	listVersions,
	restoreVersion,
	type VersionDetail,
	type VersionExport,
	type VersionOrigin,
	type VersionSummary,
} from './versions/versions';
