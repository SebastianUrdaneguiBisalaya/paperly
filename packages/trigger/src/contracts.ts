/**
 * `@paperly/trigger/contracts`: ids and payloads of the tasks the backend
 * triggers, and the streams they publish, without the task implementations. Backend code (Next.js routes)
 * imports this entry instead of the tasks, so it never pulls the PDF, OCR or
 * report code, not even its types. The tasks validate their payload with the
 * same schemas.
 *
 * @example
 * ```ts
 * import type { IngestDocumentTask } from '@paperly/trigger/contracts';
 *
 * await tasks.trigger<IngestDocumentTask>('ingest-document', { documentId });
 * ```
 *
 * @module
 */

import type { AiStreamEvent } from '@paperly/report-blocks';
import { streams, type Task } from '@trigger.dev/sdk';
import { z } from 'zod';

/** Payload of `ingest-document`: IDs only. */
export const ingestDocumentPayloadSchema = z.object({ documentId: z.uuid() });

/** Payload of `cleanup`: the workspace, plus the document when only that document was removed. */
export const cleanupPayloadSchema = z.object({ documentId: z.uuid().optional(), workspaceId: z.uuid() });

/** Payload of `generate-report`: IDs only. */
export const generateReportPayloadSchema = z.object({ reportId: z.uuid() });

/** Payload of `export-report-version`: IDs only. */
export const exportReportVersionPayloadSchema = z.object({ versionId: z.uuid() });

/** Payload of `revise-report`: IDs only; the instruction is stored in `report_revisions`. */
export const reviseReportPayloadSchema = z.object({ revisionId: z.uuid() });

/**
 * The operations `revise-report` streams while the model writes them, as
 * `@useblocknotes/core` AI stream events, so the editor's AI adapter can
 * yield them as is. Read it with the run id and a token scoped to the run.
 */
export const revisionStream = streams.define<AiStreamEvent>({ id: 'report-revision' });

/** Payload of `ingest-document`. */
export type IngestDocumentPayload = z.input<typeof ingestDocumentPayloadSchema>;

/** Payload of `cleanup`. */
export type CleanupPayload = z.input<typeof cleanupPayloadSchema>;

/** Payload of `export-report-version`. */
export type ExportReportVersionPayload = z.input<typeof exportReportVersionPayloadSchema>;

/** Payload of `revise-report`. */
export type ReviseReportPayload = z.input<typeof reviseReportPayloadSchema>;

/** Payload of `generate-report`. */
export type GenerateReportPayload = z.input<typeof generateReportPayloadSchema>;

/** `ingest-document`, as seen by code that triggers it. */
export type IngestDocumentTask = Task<'ingest-document', IngestDocumentPayload>;

/** `cleanup`, as seen by code that triggers it. */
export type CleanupTask = Task<'cleanup', CleanupPayload>;

/** `generate-report`, as seen by code that triggers it. */
export type GenerateReportTask = Task<'generate-report', GenerateReportPayload>;

/** `export-report-version`, as seen by code that triggers it. */
export type ExportReportVersionTask = Task<'export-report-version', ExportReportVersionPayload>;

/** `revise-report`, as seen by code that triggers it. */
export type ReviseReportTask = Task<'revise-report', ReviseReportPayload>;
