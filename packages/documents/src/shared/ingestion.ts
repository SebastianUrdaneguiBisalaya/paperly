/**
 * Starts `ingest-document` for a document, the same way for a first upload
 * and for a retry.
 *
 * @module
 */

import type { IngestDocumentTask } from '@paperly/trigger/contracts';
import { idempotencyKeys, tasks } from '@trigger.dev/sdk';
import { attempt, type DocumentResult } from '../errors';
import { documentRunTag } from '../progress/progress';

/** The task that processes a document. */
const INGEST_TASK = 'ingest-document';

/** Options of {@link triggerIngestion}. */
export interface IngestionOptions {
	/**
	 * Clears the idempotency key of the previous run first, so a retry starts a
	 * new run even if the failed one has not released its key yet.
	 */
	readonly reset?: boolean;
}

/**
 * Triggers `ingest-document` with a global idempotency key per document (a
 * double confirm starts one run), the user as concurrency key, and the
 * document's tag, which the progress token reads.
 *
 * @param userId - The session user, whose runs share a concurrency key.
 * @param documentId - The document to process.
 * @param options - Whether to clear the previous run's key first.
 * @returns The id of the run, or a `task_error`.
 */
export async function triggerIngestion(userId: string, documentId: string, options: IngestionOptions = {}): Promise<DocumentResult<string>> {
	return await attempt('task_error', 'Could not trigger the document ingestion.', async () => {
		const idempotencyKey = await idempotencyKeys.create(`ingest-${documentId}`, { scope: 'global' });
		if (options.reset) await idempotencyKeys.reset(INGEST_TASK, idempotencyKey);
		const handle = await tasks.trigger<IngestDocumentTask>(INGEST_TASK, { documentId }, { concurrencyKey: userId, idempotencyKey, tags: [documentRunTag(documentId)] });
		return handle.id;
	});
}
