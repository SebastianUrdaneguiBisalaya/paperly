/**
 * Reads the embedded raster images of one page.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { type DecodedImage, paintedImages } from '../operators/painted-images';
import { decodedImageSchema } from '../schemas';

/**
 * Yields the decoded images painted on a page, in drawing order. An image
 * drawn several times is yielded once.
 */
export async function* pageImages(page: PDFPageProxy): AsyncGenerator<DecodedImage> {
	const operatorList = await page.getOperatorList();
	const seen = new Set<string>();

	for (const painted of paintedImages(operatorList)) {
		if (painted.inline) {
			yield painted.inline;
			continue;
		}
		if (painted.id === null || seen.has(painted.id)) continue;
		seen.add(painted.id);

		// Images used on several pages live in `commonObjs` (ids prefixed `g_`).
		const objects = painted.id.startsWith('g_') ? page.commonObjs : page.objs;
		if (!objects.has(painted.id)) continue;
		const decoded = decodedImageSchema.safeParse(objects.get(painted.id));
		if (decoded.success) yield decoded.data;
	}
}
