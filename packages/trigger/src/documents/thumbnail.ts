/**
 * The gallery preview of a document: its first page, rendered small as WebP
 * by `@paperly/pdf` and stored next to the original.
 *
 * @module
 */

import { renderThumbnail, THUMBNAIL_CONTENT_TYPE } from '@paperly/pdf';
import { documentThumbnailKey } from '@paperly/storage';
import { logger } from '@trigger.dev/sdk';
import { getStorage, orThrow } from '../shared/services';
import { type DocumentRecord, setDocumentThumbnail } from './repository';

/** The content types a thumbnail can be rendered from. */
const RENDERABLE = new Set(['application/pdf']);

/**
 * Renders and stores the thumbnail of a document that has none. Best effort:
 * a failure is logged and leaves the document without one, so it never fails
 * the processing.
 *
 * @param document - The document, with its `thumbnailKey`.
 * @param url - A presigned URL of the original; only the first page is read.
 * @returns Whether the document has a thumbnail afterwards.
 */
export async function storeThumbnail(document: DocumentRecord, url: string): Promise<boolean> {
	if (document.thumbnailKey) return true;
	if (!RENDERABLE.has(document.contentType)) return false;
	try {
		const rendered = await renderThumbnail({ url });
		if (!rendered.ok) {
			logger.warn('Could not render the thumbnail', { code: rendered.error.code, documentId: document.id });
			return false;
		}
		const key = orThrow(documentThumbnailKey({ documentId: document.id, workspaceId: document.workspaceId }));
		orThrow(await getStorage().put({ body: rendered.data.webp, contentType: THUMBNAIL_CONTENT_TYPE, key }));
		await setDocumentThumbnail(document.id, key);
		return true;
	} catch (thrown) {
		logger.warn('Could not store the thumbnail', { documentId: document.id, error: thrown instanceof Error ? thrown.message : String(thrown) });
		return false;
	}
}
