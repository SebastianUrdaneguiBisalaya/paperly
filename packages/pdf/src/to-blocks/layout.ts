/**
 * Groups text runs into lines and orders page items for reading, column by
 * column.
 *
 * @module
 */

import type { TextRun } from './text-runs';

/** Anything placed on the page, in PDF points (origin at the bottom-left). */
export interface Box {
	readonly bottom: number;
	readonly top: number;
	readonly x1: number;
	readonly x2: number;
}

/** A line of text: runs sharing a baseline, left to right. */
export interface Line<R extends TextRun = TextRun> extends Box {
	readonly runs: readonly R[];
	/** The largest font size of the line. */
	readonly size: number;
	/** Baseline. */
	readonly y: number;
}

/** Runs on the same baseline further apart than this many font sizes start a new line (a column gutter). */
const MAX_WORD_GAP = 1;
/** Minimum width, in points, of an empty vertical band between columns. */
const MIN_GUTTER = 10;
/** Lines wider than this fraction of the content width may span columns, so they do not define gutters. */
const NARROW_LINE = 0.6;

/** Groups runs into lines. */
export function groupLines<R extends TextRun>(runs: readonly R[]): Line<R>[] {
	const sorted = [...runs].sort((a, b) => b.y - a.y || a.x - b.x);
	const lines: R[][] = [];

	for (const run of sorted) {
		const line = lines.find(candidate => {
			const last = candidate.at(-1);
			if (!last || Math.abs(last.y - run.y) > Math.max(last.size, run.size) * 0.3) return false;
			return candidate.some(other => run.x >= other.x - 1 && run.x - (other.x + other.width) <= Math.max(other.size, run.size) * MAX_WORD_GAP);
		});
		if (line) line.push(run);
		else lines.push([run]);
	}

	return lines.map(line => {
		const ordered = [...line].sort((a, b) => a.x - b.x);
		const size = Math.max(...ordered.map(run => run.size));
		const y = ordered[0]?.y ?? 0;
		return {
			bottom: y - size * 0.25,
			runs: ordered,
			size,
			top: y + size * 0.85,
			x1: Math.min(...ordered.map(run => run.x)),
			x2: Math.max(...ordered.map(run => run.x + run.width)),
			y,
		};
	});
}

/**
 * Orders boxes for reading: top to bottom, and column by column when a
 * vertical gutter separates them. Boxes that span the gutter (titles, wide
 * tables) split the page into sections that are read in turn.
 */
export function readingOrder<T extends Box>(boxes: readonly T[]): T[] {
	const sorted = [...boxes].sort((a, b) => b.top - a.top || a.x1 - b.x1);
	const gutter = findGutter(sorted);
	if (!gutter) return sorted;

	const ordered: T[] = [];
	let section: T[] = [];
	const flush = () => {
		ordered.push(...readingOrder(section.filter(box => box.x2 <= gutter.from)), ...readingOrder(section.filter(box => box.x1 >= gutter.to)));
		section = [];
	};
	for (const box of sorted) {
		if (box.x1 < gutter.from && box.x2 > gutter.to) {
			flush();
			ordered.push(box);
		} else {
			section.push(box);
		}
	}
	flush();
	return ordered;
}

/** The widest empty vertical band between narrow boxes, with at least two boxes on each side. */
function findGutter(boxes: readonly Box[]): { readonly from: number; readonly to: number } | null {
	if (boxes.length < 4) return null;
	const left = Math.min(...boxes.map(box => box.x1));
	const right = Math.max(...boxes.map(box => box.x2));
	const narrow = boxes.filter(box => box.x2 - box.x1 <= (right - left) * NARROW_LINE).sort((a, b) => a.x1 - b.x1);

	let best: { from: number; to: number } | null = null;
	let reach = narrow[0]?.x2 ?? left;
	for (const box of narrow.slice(1)) {
		if (box.x1 - reach >= MIN_GUTTER && (!best || box.x1 - reach > best.to - best.from)) best = { from: reach, to: box.x1 };
		reach = Math.max(reach, box.x2);
	}
	if (!best) return null;

	const gutter = best;
	const leftCount = boxes.filter(box => box.x2 <= gutter.from).length;
	const rightCount = boxes.filter(box => box.x1 >= gutter.to).length;
	return leftCount >= 2 && rightCount >= 2 ? gutter : null;
}
