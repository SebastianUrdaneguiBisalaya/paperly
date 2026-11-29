/**
 * A small preview of a PDF's first page, for galleries.
 *
 * @module
 */

import { createCanvas } from '@napi-rs/canvas';
import { PdfDocument } from '../document/document';
import { failure, PdfError, success } from '../errors';
import type { PdfResult, PdfSource } from '../types';

/** Width of a thumbnail, in pixels: sharp on a card about 200 px wide on a 2x screen. */
export const THUMBNAIL_WIDTH = 400;

/** WebP quality of a thumbnail (0 to 100): a page preview stays legible at a few dozen KB. */
export const THUMBNAIL_QUALITY = 70;

/** The content type of every thumbnail. */
export const THUMBNAIL_CONTENT_TYPE = 'image/webp';

/** A rendered thumbnail. */
export interface Thumbnail {
	readonly height: number;
	readonly webp: Uint8Array;
	readonly width: number;
}

/**
 * Renders the first page as a WebP {@link THUMBNAIL_WIDTH} pixels wide. Only
 * that page is loaded: with a URL source, pdf.js reads the file by ranges.
 *
 * @param source - Raw bytes or `{ url }`, e.g. a presigned URL of the original.
 * @returns The thumbnail, or a {@link PdfError} (`invalid_pdf`, `password_required`…).
 */
export async function renderThumbnail(source: PdfSource): Promise<PdfResult<Thumbnail>> {
	const opened = await PdfDocument.open(source);
	if (!opened.ok) return opened;
	const pdf = opened.data;
	try {
		let thumbnail: Thumbnail | null = null;
		const rendered = await pdf.eachPage(
			async ({ page }) => {
				const base = page.getViewport({ scale: 1 });
				const viewport = page.getViewport({ scale: THUMBNAIL_WIDTH / base.width });
				const width = Math.max(1, Math.round(viewport.width));
				const height = Math.max(1, Math.round(viewport.height));
				const canvas = createCanvas(width, height);
				// Pages without a background are transparent; a thumbnail shows them on white, as a viewer does.
				const context = canvas.getContext('2d');
				context.fillStyle = '#ffffff';
				context.fillRect(0, 0, width, height);
				await page.render({ canvas, viewport }).promise;
				thumbnail = { height, webp: await canvas.encode('webp', THUMBNAIL_QUALITY), width };
			},
			{ pages: [1] }
		);
		if (!rendered.ok) return rendered;
		return thumbnail ? success(thumbnail) : failure(new PdfError('invalid_pdf', 'The PDF has no pages.'));
	} finally {
		await pdf.close();
	}
}
