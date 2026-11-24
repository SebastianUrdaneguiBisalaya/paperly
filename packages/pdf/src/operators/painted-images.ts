/**
 * Reports where each raster image is drawn on a page.
 *
 * @module
 */

import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { z } from 'zod';
import { decodedImageSchema, type Matrix } from '../schemas';
import { type OperatorList, walkOperators } from './walk';

/** Decoded pixels of an image, as pdf.js produces them. */
export type DecodedImage = z.output<typeof decodedImageSchema>;

/** An image drawn on the page. */
export interface PaintedImage {
	/** The pdf.js object id, or `null` for inline images (their data is in `inline`). */
	readonly id: string | null;
	/** Decoded data of an inline image. */
	readonly inline: DecodedImage | null;
	/** The current transformation matrix: the image is the unit square mapped by it. */
	readonly transform: Matrix;
}

const imageIdSchema = z.string().min(1);

/** Lists every raster image painted by the operator list, in drawing order. */
export function paintedImages(operatorList: OperatorList): PaintedImage[] {
	const images: PaintedImage[] = [];
	walkOperators(operatorList, (fn, args, transform) => {
		if (fn === OPS.paintImageXObject || fn === OPS.paintImageXObjectRepeat) {
			const id = imageIdSchema.safeParse(args?.[0]);
			if (id.success) images.push({ id: id.data, inline: null, transform });
		} else if (fn === OPS.paintInlineImageXObject) {
			const inline = decodedImageSchema.safeParse(args?.[0]);
			if (inline.success) images.push({ id: null, inline: inline.data, transform });
		}
	});
	return images;
}

/** Fraction of the page area (`view` = `[x1, y1, x2, y2]`) covered by an image drawn with `transform`. */
export function coverage(transform: Matrix, view: readonly number[]): number {
	const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = view;
	const pageArea = (x2 - x1) * (y2 - y1);
	if (pageArea <= 0) return 0;

	const [a, b, c, d, e, f] = transform;
	const xs = [e, a + e, c + e, a + c + e];
	const ys = [f, b + f, d + f, b + d + f];
	const width = Math.min(Math.max(...xs), x2) - Math.max(Math.min(...xs), x1);
	const height = Math.min(Math.max(...ys), y2) - Math.max(Math.min(...ys), y1);
	return width > 0 && height > 0 ? Math.min(1, (width * height) / pageArea) : 0;
}
