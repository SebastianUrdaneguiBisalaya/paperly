/**
 * `ingest-document`: reads an uploaded document unit by unit with the
 * extractor of its content type, stores blocks as they arrive, sends units
 * that need a vision model to `process-page`, then indexes the document.
 *
 * @module
 */

import type { ExtractedUnit } from '@paperly/blocks';
import { documentTmpPrefix, figureAssetKey, pageRenderKey } from '@paperly/storage';
import { AbortTaskRunError, metadata, schemaTask } from '@trigger.dev/sdk';
import { ingestDocumentPayloadSchema } from '../contracts';
import { INGEST_MACHINE, INGEST_MAX_DURATION, INGEST_OOM_MACHINE, ingestConcurrency } from '../limits';
import { getStorage, orThrow } from '../shared/services';
import { withAssetKeys } from './assets';
import { extractorFor, isRetryable } from './extractors';
import { sha256OfUrl } from './hash';
import { indexDocument } from './index-document';
import { processPage } from './process-page';
import { type DocumentRecord, loadDocument, replacePageBlocks, saveUnit, setDocumentSha256, setDocumentStatus } from './repository';
import { storeThumbnail } from './thumbnail';

/** Most items in one `batchTriggerAndWait`. */
const MAX_BATCH_ITEMS = 1000;

/**
 * Trigger it with `idempotencyKey` derived from the document id and
 * `concurrencyKey: userId`. Safe to retry: units, blocks and S3 keys are
 * deterministic and overwritten, and child runs use idempotency keys scoped
 * to this run, so a retry reuses the pages already processed.
 *
 * The document's SHA-256 is computed first, streaming the stored file, then
 * its thumbnail is rendered from the first page (best effort: a failure only
 * leaves it without one).
 *
 * Metadata: `stage` (`extracting` → `pages` → `indexing` → `ready`),
 * `units` (extracted so far), `pages` (units sent to `process-page`).
 *
 * @example
 * ```ts
 * import type { ingestDocument } from '@paperly/trigger';
 *
 * await tasks.trigger<typeof ingestDocument>('ingest-document', { documentId }, {
 * 	concurrencyKey: userId,
 * 	idempotencyKey: await idempotencyKeys.create(`ingest-${documentId}`, { scope: 'global' }),
 * });
 * ```
 */
export const ingestDocument = schemaTask({
	concurrency: ingestConcurrency,
	id: 'ingest-document',
	machine: INGEST_MACHINE,
	maxDuration: INGEST_MAX_DURATION,
	onFailure: async ({ payload }) => {
		await setDocumentStatus(payload.documentId, 'failed');
		const document = await loadDocument(payload.documentId);
		if (document) await deleteTemporaryObjects(document);
	},
	retry: { outOfMemory: { machine: INGEST_OOM_MACHINE } },
	run: async ({ documentId }) => {
		const document = await loadDocument(documentId);
		if (!document) throw new AbortTaskRunError(`Document ${documentId} not found.`);
		const extractor = extractorFor(document.contentType);
		if (!extractor) throw new AbortTaskRunError(`Unsupported content type "${document.contentType}".`);

		await setDocumentStatus(documentId, 'processing');
		metadata.set('stage', 'extracting').set('units', 0);

		const source = orThrow(await getStorage().createDownload({ key: document.storageKey }));
		// Computed from the stored object, never taken from the client; a retry reuses the stored hash.
		if (!document.sha256) await setDocumentSha256(documentId, await sha256OfUrl(source.url));
		// A retry keeps the stored thumbnail.
		await storeThumbnail(document, source.url);
		// Only unit numbers are kept; blocks and images leave memory as soon as they are stored.
		const pages: number[] = [];
		const extracted = await extractor.extract({ url: source.url }, async unit => {
			if (await storeUnit(document, unit)) pages.push(unit.unit);
			metadata.increment('units', 1);
		});
		if (!extracted.ok) {
			if (!isRetryable(extracted.error.code)) throw new AbortTaskRunError(`${extracted.error.code}: ${extracted.error.message}`);
			throw extracted.error;
		}
		const { unitCount } = extracted.data;
		await setDocumentStatus(documentId, 'processing', unitCount);

		metadata.set('stage', 'pages').set('pages', pages.length);
		for (let start = 0; start < pages.length; start += MAX_BATCH_ITEMS) {
			const batch = pages.slice(start, start + MAX_BATCH_ITEMS).map(page => ({ options: { idempotencyKey: `page-${documentId}-${page}` }, payload: { documentId, page } }));
			const result = await processPage.batchTriggerAndWait(batch);
			const failed = result.runs.filter(run => !run.ok);
			if (failed.length > 0) throw new Error(`${failed.length} pages of document ${documentId} failed.`);
		}
		await deleteTemporaryObjects(document);

		metadata.set('stage', 'indexing');
		const indexed = await indexDocument.triggerAndWait({ documentId }, { idempotencyKey: `index-${documentId}` });
		if (!indexed.ok) throw new Error(`Indexing of document ${documentId} failed.`);

		await setDocumentStatus(documentId, 'ready');
		metadata.set('stage', 'ready');
		return { chunkCount: indexed.output.chunkCount, unitCount, visionPages: pages.length };
	},
	schema: ingestDocumentPayloadSchema,
});

/**
 * Stores one unit. A unit that needs vision gets its render uploaded; a
 * readable unit gets its assets uploaded and its blocks stored with the S3
 * keys of their figures.
 *
 * @returns Whether the unit has vision work left for `process-page`.
 */
async function storeUnit(document: DocumentRecord, unit: ExtractedUnit): Promise<boolean> {
	const storage = getStorage();
	const ids = { documentId: document.id, workspaceId: document.workspaceId };

	if (unit.needsVision) {
		const key = orThrow(pageRenderKey({ ...ids, page: unit.unit }));
		orThrow(await storage.put({ body: unit.needsVision, contentType: 'image/png', key }));
		await saveUnit(document.id, unit.unit, 'scanned');
		return true;
	}

	const keys = new Map<string, string>();
	for (const asset of unit.assets) {
		const key = orThrow(figureAssetKey({ ...ids, assetId: asset.id }));
		orThrow(await storage.put({ body: asset.png, contentType: 'image/png', key }));
		keys.set(asset.id, key);
	}
	const blocks = withAssetKeys(unit.blocks, keys);
	await replacePageBlocks(document.id, unit.unit, blocks);
	await saveUnit(document.id, unit.unit, 'digital');
	return blocks.some(block => block.type === 'figure');
}

/** Deletes the document's temporary renders and figure images. */
async function deleteTemporaryObjects(document: DocumentRecord): Promise<void> {
	const prefix = orThrow(documentTmpPrefix({ documentId: document.id, workspaceId: document.workspaceId }));
	const report = orThrow(await getStorage().deleteByPrefix(prefix));
	if (report.failed.length > 0) throw new Error(`Could not delete ${report.failed.length} temporary objects of document ${document.id}.`);
}
