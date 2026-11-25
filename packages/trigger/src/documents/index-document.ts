/**
 * `index-document`: chunks and embeds a document's blocks with `@paperly/rag`.
 *
 * @module
 */

import { recordUsage } from '@paperly/billing';
import { indexDocument as indexChunks } from '@paperly/rag';
import { AbortTaskRunError, logger, schemaTask } from '@trigger.dev/sdk';
import { z } from 'zod';
import { EMBED_MACHINE, EMBED_MAX_DURATION, embedConcurrency } from '../limits';
import { loadDocument } from './repository';

/** Payload of `index-document`: IDs only. */
export const indexDocumentPayloadSchema = z.object({ documentId: z.uuid() });

/** Safe to retry: chunks are upserted by position and leftovers are deleted. */
export const indexDocument = schemaTask({
	concurrency: embedConcurrency,
	id: 'index-document',
	machine: EMBED_MACHINE,
	maxDuration: EMBED_MAX_DURATION,
	run: async ({ documentId }) => {
		const document = await loadDocument(documentId);
		if (!document) throw new AbortTaskRunError(`Document ${documentId} not found.`);

		const indexed = await indexChunks({ documentId, workspaceId: document.workspaceId });
		if (!indexed.ok) {
			if (indexed.error.code === 'not_found' || indexed.error.code === 'validation_error') throw new AbortTaskRunError(indexed.error.message);
			throw indexed.error;
		}

		const { chunkCount, cost, provider } = indexed.data;
		const recorded = await recordUsage({ cost, feature: 'embedding', provider, userId: document.userId, workspaceId: document.workspaceId });
		if (!recorded.ok) logger.error('Could not record the embedding usage', { documentId, error: recorded.error.message });
		return { chunkCount };
	},
	schema: indexDocumentPayloadSchema,
});
