'use client';

/**
 * Uploading an image selected in the viewer (a figure or an area cropped from
 * the page): signed by the server, PUT straight to S3.
 *
 * @module
 */

import { z } from 'zod';
import { putPresigned } from '../api/presigned-put';
import { requestApi, unwrap } from '../api/request';

const signedImageSchema = z.object({ headers: z.record(z.string(), z.string()).readonly(), key: z.string(), method: z.literal('PUT'), url: z.string() }).readonly();

/**
 * Uploads a selected image of a document and returns its key, to send with the selection.
 *
 * @param workspaceId - The workspace.
 * @param documentId - The document the image was cropped from.
 * @param image - The PNG.
 * @throws A `ClientError` when the upload cannot be signed or sent.
 */
export async function uploadSelectionImage(workspaceId: string, documentId: string, image: Blob): Promise<string> {
	const signed = unwrap(
		await requestApi(`/api/workspaces/${encodeURIComponent(workspaceId)}/selection-images`, signedImageSchema, {
			body: JSON.stringify({ documentId, sizeBytes: image.size }),
			headers: { 'Content-Type': 'application/json' },
			method: 'POST',
		})
	);
	await putPresigned(signed, new File([image], 'selection.png', { type: 'image/png' }), () => undefined);
	return signed.key;
}
