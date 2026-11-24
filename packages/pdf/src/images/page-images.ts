/**
 * Reads the embedded raster images of one page.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { type DecodedImage, paintedImages } from '../operators/painted-images';
import { decodedImageSchema, type Matrix } from '../schemas';

/** A decoded image and where it is drawn. */
export interface PageImage {
	readonly image: DecodedImage;
	/** The current transformation matrix when the image is drawn: it maps the unit square to the page. */
	readonly transform: Matrix;
}

/**
 * Yields the decoded images painted on a page, in drawing order. An image
 * drawn several times is yielded once, with its first position.
 */
export async function* pageImages(page: PDFPageProxy): AsyncGenerator<PageImage> {
	const operatorList = await page.getOperatorList();
	const seen = new Set<string>();

	for (const painted of paintedImages(operatorList)) {
		if (painted.inline) {
			yield { image: painted.inline, transform: painted.transform };
			continue;
		}
		if (painted.id === null || seen.has(painted.id)) continue;
		seen.add(painted.id);

		// Images used on several pages live in `commonObjs` (ids prefixed `g_`).
		const objects = painted.id.startsWith('g_') ? page.commonObjs : page.objs;
		if (!objects.has(painted.id)) continue;
		const decoded = decodedImageSchema.safeParse(objects.get(painted.id));
		if (decoded.success) yield { image: decoded.data, transform: painted.transform };
	}
}
