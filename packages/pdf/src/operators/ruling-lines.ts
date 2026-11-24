/**
 * Extracts the horizontal and vertical lines drawn on a page: stroked lines,
 * rectangle edges and thin filled rectangles (rules drawn as bars).
 *
 * @module
 */

import { OPS } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { z } from 'zod';
import type { Matrix } from '../schemas';
import { applyMatrix, type OperatorList, walkOperators } from './walk';

/** An axis-aligned segment in page space. For horizontals `at` is `y`; for verticals it is `x`. */
export interface Segment {
	/** The constant coordinate. */
	readonly at: number;
	/** Start of the varying coordinate (`from <= to`). */
	readonly from: number;
	readonly to: number;
}

/** The ruling lines of a page. */
export interface RulingLines {
	readonly horizontal: readonly Segment[];
	readonly vertical: readonly Segment[];
}

/** pdf.js `DrawOPS` codes used inside `constructPath` path data (not exported by pdf.js). */
const DRAW = { closePath: 4, curveTo: 2, lineTo: 1, moveTo: 0, quadraticCurveTo: 3 } as const;

/** Max deviation from the axis, in points, for a segment to count as horizontal or vertical. */
const AXIS_TOLERANCE = 1;
/** Segments shorter than this, in points, are ignored. */
const MIN_LENGTH = 4;

const constructPathSchema = z.tuple(
	[z.number(), z.array(z.custom<Float32Array>(value => value instanceof Float32Array))],
	z.custom(() => true)
);

/** Collects the axis-aligned segments of every painted path (paths only used as clips are skipped). */
export function rulingLines(operatorList: OperatorList): RulingLines {
	const horizontal: Segment[] = [];
	const vertical: Segment[] = [];

	walkOperators(operatorList, (fn, args, transform) => {
		if (fn !== OPS.constructPath) return;
		const parsed = constructPathSchema.safeParse(args);
		if (!parsed.success || parsed.data[0] === OPS.endPath) return;
		for (const data of parsed.data[1]) {
			for (const [x1, y1, x2, y2] of pathSegments(data, transform)) {
				if (Math.abs(y1 - y2) <= AXIS_TOLERANCE && Math.abs(x1 - x2) >= MIN_LENGTH) horizontal.push(segment((y1 + y2) / 2, x1, x2));
				else if (Math.abs(x1 - x2) <= AXIS_TOLERANCE && Math.abs(y1 - y2) >= MIN_LENGTH) vertical.push(segment((x1 + x2) / 2, y1, y2));
			}
		}
	});
	return { horizontal, vertical };
}

/** Straight segments of a path, in page space. Curves only move the current point. */
function pathSegments(data: Float32Array, transform: Matrix): (readonly [number, number, number, number])[] {
	const segments: (readonly [number, number, number, number])[] = [];
	let start: readonly [number, number] = [0, 0];
	let current: readonly [number, number] = [0, 0];
	let index = 0;

	while (index < data.length) {
		const op = data[index++];
		const read = (count: number) => {
			const values = Array.from(data.subarray(index, index + count));
			index += count;
			return values;
		};
		if (op === DRAW.moveTo) {
			const [x = 0, y = 0] = read(2);
			current = applyMatrix(transform, x, y);
			start = current;
		} else if (op === DRAW.lineTo) {
			const [x = 0, y = 0] = read(2);
			const next = applyMatrix(transform, x, y);
			segments.push([current[0], current[1], next[0], next[1]]);
			current = next;
		} else if (op === DRAW.curveTo) {
			const [, , , , x = 0, y = 0] = read(6);
			current = applyMatrix(transform, x, y);
		} else if (op === DRAW.quadraticCurveTo) {
			const [, , x = 0, y = 0] = read(4);
			current = applyMatrix(transform, x, y);
		} else if (op === DRAW.closePath) {
			segments.push([current[0], current[1], start[0], start[1]]);
			current = start;
		} else {
			break;
		}
	}
	return segments;
}

function segment(at: number, a: number, b: number): Segment {
	return { at, from: Math.min(a, b), to: Math.max(a, b) };
}
