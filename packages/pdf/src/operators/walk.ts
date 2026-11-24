/**
 * Walks a pdf.js operator list while tracking the current transformation
 * matrix (CTM), so every drawing operation can be placed in page space.
 *
 * @module
 */

import { OPS, type PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { type Matrix, matrixSchema } from '../schemas';

/** A page's operator list as returned by pdf.js. */
export type OperatorList = Awaited<ReturnType<PDFPageProxy['getOperatorList']>>;

/** Receives each operator with its raw arguments and the CTM in effect. */
export type OperatorVisitor = (fn: number, args: OperatorList['argsArray'][number], transform: Matrix) => void;

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** Calls `visit` for every operator, applying `save`, `restore`, `transform` and form XObject matrices. */
export function walkOperators(operatorList: OperatorList, visit: OperatorVisitor): void {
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
			default:
				visit(fn, args, current);
		}
	});
}

/** Maps a point through a matrix. */
export function applyMatrix([a, b, c, d, e, f]: Matrix, x: number, y: number): readonly [number, number] {
	return [a * x + c * y + e, b * x + d * y + f];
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
