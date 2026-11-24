/**
 * Walks a page's operator list and reports where each raster image is drawn.
 *
 * @module
 */

import { OPS, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { z } from 'zod';
import { decodedImageSchema, type Matrix, matrixSchema } from '../schemas';

type OperatorList = Awaited<ReturnType<PDFPageProxy['getOperatorList']>>;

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

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];
const imageIdSchema = z.string().min(1);

/** Lists every raster image painted by the operator list, in drawing order. */
export function paintedImages(operatorList: OperatorList): PaintedImage[] {
	const images: PaintedImage[] = [];
	const stack: Matrix[] = [];
	let current = IDENTITY;

	operatorList.fnArray.forEach((fn, index) => {
		const args = operatorList.argsArray[index];
		switch (fn) {
			case OPS.save:
				stack.push(current);
				break;
			case OPS.restore:
				current = stack.pop() ?? IDENTITY;
				break;
			case OPS.transform: {
				const parsed = matrixSchema.safeParse(args);
				if (parsed.success) current = multiply(parsed.data, current);
				break;
			}
			case OPS.paintFormXObjectBegin: {
				stack.push(current);
				const parsed = matrixSchema.safeParse(args?.[0]);
				if (parsed.success) current = multiply(parsed.data, current);
				break;
			}
			case OPS.paintFormXObjectEnd:
				current = stack.pop() ?? IDENTITY;
				break;
			case OPS.paintImageXObject:
			case OPS.paintImageXObjectRepeat: {
				const id = imageIdSchema.safeParse(args?.[0]);
				if (id.success) images.push({ id: id.data, inline: null, transform: current });
				break;
			}
			case OPS.paintInlineImageXObject: {
				const inline = decodedImageSchema.safeParse(args?.[0]);
				if (inline.success) images.push({ id: null, inline: inline.data, transform: current });
				break;
			}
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

/** `m1 × m2`: applies `m1` in the space defined by `m2`. */
function multiply(m1: Matrix, m2: Matrix): Matrix {
	return [
		m1[0] * m2[0] + m1[1] * m2[2],
		m1[0] * m2[1] + m1[1] * m2[3],
		m1[2] * m2[0] + m1[3] * m2[2],
		m1[2] * m2[1] + m1[3] * m2[3],
		m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
		m1[4] * m2[1] + m1[5] * m2[3] + m2[5],
	];
}
