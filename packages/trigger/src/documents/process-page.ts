/**
 * `process-page`: the vision work of one unit. A scanned unit is read into
 * blocks from its temporary render; every figure without a description gets
 * one. Images go to the model by presigned URL.
 *
 * @module
 */

import { describeFigure, pageToBlocks } from '@paperly/ocr';
import { pageRenderKey } from '@paperly/storage';
import { AbortTaskRunError, logger, schemaTask } from '@trigger.dev/sdk';
import { z } from 'zod';
import { PAGE_MACHINE, PAGE_MAX_DURATION, pageConcurrency } from '../limits';
import { getStorage, loadVisionModel, orThrow, recordModelUsage, type VisionModel } from '../shared/services';
import { loadDocument, pendingFigures, replacePageBlocks, saveFigureDescription, unitKind } from './repository';

/** Payload of `process-page`: IDs only. */
export const processPagePayloadSchema = z.object({ documentId: z.uuid(), page: z.int().positive() });

/**
 * Safe to retry: the page's blocks are replaced, not appended, and figures
 * that already have a description are skipped.
 */
export const processPage = schemaTask({
	concurrency: pageConcurrency,
	id: 'process-page',
	machine: PAGE_MACHINE,
	maxDuration: PAGE_MAX_DURATION,
	run: async ({ documentId, page }) => {
		const document = await loadDocument(documentId);
		if (!document) throw new AbortTaskRunError(`Document ${documentId} not found.`);
		const kind = await unitKind(documentId, page);
		if (!kind) throw new AbortTaskRunError(`Unit ${page} of document ${documentId} was not extracted.`);

		const storage = getStorage();
		let vision: VisionModel | null = null;
		const model = async () => {
			vision ??= await loadVisionModel();
			return vision;
		};

		let blocks: number | null = null;
		if (kind === 'scanned') {
			const { catalog, model: languageModel } = await model();
			const render = orThrow(await storage.createDownload({ key: orThrow(pageRenderKey({ documentId, page, workspaceId: document.workspaceId })) }));
			const read = await pageToBlocks({ imageUrl: render.url, model: languageModel, page });
			const usage = read.ok ? read.data.usage : read.error.usage;
			if (usage) await recordModelUsage(document, catalog, usage, 'vision');
			if (!read.ok) {
				if (read.error.code === 'validation_error') throw new AbortTaskRunError(read.error.message);
				throw read.error;
			}
			await replacePageBlocks(documentId, page, read.data.blocks);
			blocks = read.data.blocks.length;
		}

		let described = 0;
		for (const figure of await pendingFigures(documentId, page)) {
			const { catalog, model: languageModel } = await model();
			const image = orThrow(await storage.createDownload({ key: figure.assetKey }));
			const result = await describeFigure({ imageUrl: image.url, model: languageModel });
			const usage = result.ok ? result.data.usage : result.error.usage;
			if (usage) await recordModelUsage(document, catalog, usage, 'figure');
			if (result.ok) {
				await saveFigureDescription(documentId, figure, result.data.description);
				described++;
			} else if (result.error.code === 'provider_error') {
				throw result.error;
			} else {
				// An unusable answer is not worth paying for again: the figure keeps an empty description.
				logger.warn('Figure left without a description', { blockId: figure.id, code: result.error.code, documentId, page });
			}
		}

		return { blocks, described, page };
	},
	schema: processPagePayloadSchema,
});
