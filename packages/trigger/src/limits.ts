/**
 * Concurrency, machines and durations of every task, in one place. The
 * concurrency totals add up to 20, the production concurrency of the
 * Trigger.dev Free plan.
 *
 * @module
 */

import { concurrencyLimit } from '@trigger.dev/sdk';

/** Document ingestion: 3 at once, 1 per user (trigger it with `concurrencyKey: userId`). */
export const ingestConcurrency = concurrencyLimit({ name: 'ingest', perKey: 1, total: 3 });

/** Vision OCR and figure descriptions, one page per run. */
export const pageConcurrency = concurrencyLimit({ name: 'page', total: 10 });

/** Chunking and embeddings. */
export const embedConcurrency = concurrencyLimit({ name: 'embed', total: 3 });

/** Report generation (PDF export). */
export const reportConcurrency = concurrencyLimit({ name: 'report', total: 2 });

/** S3 deletions of removed documents and workspaces; `backfill-thumbnails` shares it, as maintenance work. */
export const cleanupConcurrency = concurrencyLimit({ name: 'cleanup', total: 2 });

/* Machines (vCPU / GB): micro 0.25/0.25, small-1x 0.5/0.5, small-2x 1/1, medium-2x 2/4. */

export const INGEST_MACHINE = 'small-2x';
/** Machine of the retry after an out-of-memory crash of `ingest-document`. */
export const INGEST_OOM_MACHINE = 'medium-2x';
export const PAGE_MACHINE = 'small-1x';
export const EMBED_MACHINE = 'small-1x';
export const REPORT_MACHINE = 'small-2x';
export const CLEANUP_MACHINE = 'micro';
/** Rendering a first page with pdf.js needs more memory than `micro`. */
export const BACKFILL_MACHINE = 'small-1x';

/* Maximum compute seconds of one attempt. */

export const INGEST_MAX_DURATION = 3600;
export const PAGE_MAX_DURATION = 600;
export const EMBED_MAX_DURATION = 1800;
export const REPORT_MAX_DURATION = 900;
export const CLEANUP_MAX_DURATION = 600;
export const BACKFILL_MAX_DURATION = 3600;
