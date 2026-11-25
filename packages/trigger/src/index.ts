/**
 * `@paperly/trigger`: the Trigger.dev tasks. Backend code triggers them by id
 * with a type-only import, never importing the task instances.
 *
 * Document pipeline: `ingest-document` → `process-page` (vision units and
 * figures) → `index-document`; `cleanup` removes S3 data of deleted documents
 * and workspaces; `expire-uploads` deletes uploads that were never confirmed. Reports: `generate-report` writes, renders and uploads a
 * report. Payloads carry IDs only. Concurrency, machines and
 * durations are defined in `./limits`.
 *
 * @packageDocumentation
 */

export { renewBillingPeriods } from './billing/renew-billing-periods';
export { cleanup } from './documents/cleanup';
export { expireUploads } from './documents/expire-uploads';
export { indexDocument } from './documents/index-document';
export { ingestDocument } from './documents/ingest-document';
export { processPage } from './documents/process-page';
export { generateReport } from './reports/generate-report';
