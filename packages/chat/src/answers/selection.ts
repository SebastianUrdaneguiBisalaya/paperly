/**
 * Selections sent with a question: text, a figure or an area the user
 * selected in the document viewer. The server checks the document belongs to
 * the workspace and reads its name; a selected image must be one uploaded to
 * that document's selections. `selection-text` writes them for the model.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { documentBlocks, documents, type MessageSelection } from '@paperly/database/schema';
import { type PresignedUpload, selectionImagePrefix, selectionImageUploadPrefix } from '@paperly/storage';
import { and, eq } from 'drizzle-orm';
import { attempt, type ChatResult, failure, fromStorage, success } from '../errors';
import { getStorage } from '../shared/storage';
import { MAX_SELECTION_IMAGE_BYTES, SELECTION_IMAGE_CONTENT_TYPE, type SelectionInput, type SignSelectionImageBody } from './schemas';
import { countLines } from './selection-text';

/** How long the model may read a selected image, in seconds. */
const IMAGE_URL_EXPIRES_IN = 10 * 60;

/** The name of a document of the workspace, or `not_found`. */
async function documentName(access: WorkspaceAccess, documentId: string): Promise<ChatResult<string>> {
	const rows = await attempt('Could not load the selected document.', () =>
		db
			.select({ name: documents.name })
			.from(documents)
			.where(and(eq(documents.id, documentId), eq(documents.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [document] = rows.data;
	return document ? success(document.name) : failure('not_found', 'Document not found.');
}

/**
 * The selection to store with a question: with its document's name, and its
 * line count (text) or its figure's description (image).
 *
 * @param access - From `requireWorkspaceAccess`; the document must belong to its workspace.
 * @param input - The selection from the request.
 * @returns The selection, or `not_found` for a document of another workspace or an image that was not uploaded.
 */
export async function resolveSelection(access: WorkspaceAccess, input: SelectionInput): Promise<ChatResult<MessageSelection>> {
	const name = await documentName(access, input.documentId);
	if (!name.ok) return name;
	if (input.kind === 'text') return success({ documentId: input.documentId, documentName: name.data, kind: 'text', lines: countLines(input.text), page: input.page, text: input.text });

	const uploaded = await checkUploadedImage(access, input.documentId, input.key);
	if (!uploaded.ok) return uploaded;
	const description = input.source === 'figure' && input.blockId ? await figureDescription(input.documentId, input.blockId) : null;
	return success({ description, documentId: input.documentId, documentName: name.data, key: input.key, kind: 'image', page: input.page, source: input.source });
}

/**
 * The selections to store with a question, in order, each resolved by
 * {@link resolveSelection}.
 *
 * @param access - From `requireWorkspaceAccess`; every document must belong to its workspace.
 * @param inputs - The selections from the request.
 * @returns The selections, or the first failure.
 */
export async function resolveSelections(access: WorkspaceAccess, inputs: readonly SelectionInput[]): Promise<ChatResult<readonly MessageSelection[]>> {
	const resolved = await Promise.all(inputs.map(input => resolveSelection(access, input)));
	const selections: MessageSelection[] = [];
	for (const result of resolved) {
		if (!result.ok) return result;
		selections.push(result.data);
	}
	return success(selections);
}

/** A selected image must be a PNG within the limit, uploaded to the document's selections. */
async function checkUploadedImage(access: WorkspaceAccess, documentId: string, key: string): Promise<ChatResult<null>> {
	const prefix = selectionImagePrefix({ documentId, workspaceId: access.workspaceId });
	if (!prefix.ok) return fromStorage(prefix.error);
	if (!key.startsWith(prefix.data)) return failure('not_found', 'The selected image was not found.');
	const storage = getStorage();
	if (!storage.ok) return storage;
	const stored = await storage.data.head(key);
	if (!stored.ok) return stored.error.code === 'not_found' ? failure('not_found', 'The selected image was not uploaded.') : fromStorage(stored.error);
	if (stored.data.contentType !== SELECTION_IMAGE_CONTENT_TYPE || stored.data.size > MAX_SELECTION_IMAGE_BYTES) return failure('not_found', 'The selected image is not valid.');
	return success(null);
}

/** The LLM description of a figure block; `null` when there is none. Failures are logged: the image is still sent. */
async function figureDescription(documentId: string, blockId: string): Promise<string | null> {
	const rows = await attempt('Could not load the figure.', () =>
		db
			.select({ content: documentBlocks.content })
			.from(documentBlocks)
			.where(and(eq(documentBlocks.documentId, documentId), eq(documentBlocks.blockId, blockId)))
			.limit(1)
	);
	if (!rows.ok) {
		console.error('[chat] Could not load the figure description.', rows.error);
		return null;
	}
	const block = rows.data[0]?.content;
	return block?.type === 'figure' && block.description.trim() !== '' ? block.description : null;
}

/**
 * Signs the browser upload of an image selected in a document of the
 * workspace (a figure or an area cropped from the page, as PNG). S3 enforces
 * the content type and the exact size.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param body - The document and the image's size.
 * @returns The upload to PUT, `not_found` for a document of another workspace, or a `*_error`.
 */
export async function signSelectionImage(access: WorkspaceAccess, body: SignSelectionImageBody): Promise<ChatResult<PresignedUpload>> {
	const name = await documentName(access, body.documentId);
	if (!name.ok) return name;
	const prefix = selectionImageUploadPrefix({ documentId: body.documentId, workspaceId: access.workspaceId });
	if (!prefix.ok) return fromStorage(prefix.error);
	const storage = getStorage();
	if (!storage.ok) return storage;
	const upload = await storage.data.createUpload({
		allowedContentTypes: [SELECTION_IMAGE_CONTENT_TYPE],
		contentType: SELECTION_IMAGE_CONTENT_TYPE,
		filename: 'selection.png',
		maxSize: MAX_SELECTION_IMAGE_BYTES,
		prefix: prefix.data,
		size: body.sizeBytes,
	});
	return upload.ok ? success(upload.data) : fromStorage(upload.error);
}

/** A short-lived URL the model reads a selected image from. */
export async function selectionImageUrl(key: string): Promise<ChatResult<URL>> {
	const storage = getStorage();
	if (!storage.ok) return storage;
	const download = await storage.data.createDownload({ expiresIn: IMAGE_URL_EXPIRES_IN, key });
	return download.ok ? success(new URL(download.data.url)) : fromStorage(download.error);
}

/** Deletes the images selected in messages, e.g. with their conversation. Best effort: failures are logged. */
export async function deleteSelectionImages(selections: readonly MessageSelection[]): Promise<void> {
	const keys = selections.flatMap(selection => (selection.kind === 'image' ? [selection.key] : []));
	if (keys.length === 0) return;
	const storage = getStorage();
	if (!storage.ok) return console.error('[chat] Could not delete the selected images.', storage.error);
	const deleted = await storage.data.deleteMany(keys);
	if (!deleted.ok) console.error('[chat] Could not delete the selected images.', deleted.error);
}
