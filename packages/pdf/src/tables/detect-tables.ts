/**
 * Detects tables drawn with ruling lines ("lattice" tables) and fills their
 * cells with the page text. Borderless tables are not detected.
 *
 * @module
 */

import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { type RulingLines, rulingLines, type Segment } from '../operators/ruling-lines';

/** Distance, in points, under which two lines or coordinates are treated as the same. */
const SNAP = 2;

/** A table found on a page. */
export interface DetectedTable {
	/** Bounding box in PDF points, origin at the bottom-left: `[x1, y1, x2, y2]`. */
	readonly bbox: readonly [number, number, number, number];
	/** Cell texts, top row first. Spanning cells keep their text in the cell where it starts. */
	readonly rows: readonly (readonly string[])[];
}

/** A positioned text run of the page. */
interface TextRun {
	readonly size: number;
	readonly text: string;
	readonly width: number;
	readonly x: number;
	readonly y: number;
}

/** Detects the ruled tables of a page, top to bottom. */
export async function detectTables(page: PDFPageProxy): Promise<DetectedTable[]> {
	const grids = findGrids(rulingLines(await page.getOperatorList()));
	if (grids.length === 0) return [];

	const content = await page.getTextContent();
	const runs: TextRun[] = content.items.flatMap(item => {
		if (!('str' in item) || item.str.trim() === '') return [];
		const [, , c = 0, d = 0, x = 0, y = 0] = item.transform;
		return [{ size: Math.hypot(c, d) || item.height, text: item.str, width: item.width, x, y }];
	});
	return grids.map(grid => fillGrid(grid, runs));
}

/** Column x positions (left to right) and row y positions (top to bottom) of one table. */
export interface Grid {
	readonly xs: readonly number[];
	readonly ys: readonly number[];
}

/**
 * Groups connected horizontal and vertical lines into grids. A grid needs at
 * least two cells, so a single framed box is not a table.
 */
export function findGrids(lines: RulingLines): Grid[] {
	const horizontal = mergeSegments(lines.horizontal);
	const vertical = mergeSegments(lines.vertical);
	const segments = [...horizontal.map(line => ({ line, horizontal: true })), ...vertical.map(line => ({ line, horizontal: false }))];

	// Union-find over intersecting horizontal/vertical pairs.
	const parent = segments.map((_, index) => index);
	const root = (index: number): number => {
		let current = index;
		while (parent[current] !== current) current = parent[current] ?? current;
		return current;
	};
	horizontal.forEach((h, hi) => {
		vertical.forEach((v, vi) => {
			if (intersects(h, v)) parent[root(hi)] = root(horizontal.length + vi);
		});
	});

	const components = new Map<number, { horizontal: Segment[]; vertical: Segment[] }>();
	segments.forEach((segment, index) => {
		const key = root(index);
		const component = components.get(key) ?? { horizontal: [], vertical: [] };
		(segment.horizontal ? component.horizontal : component.vertical).push(segment.line);
		components.set(key, component);
	});

	const grids: Grid[] = [];
	for (const component of components.values()) {
		const xs = cluster(component.vertical.map(line => line.at));
		const ys = cluster(component.horizontal.map(line => line.at)).reverse();
		if (xs.length < 2 || ys.length < 2 || (xs.length - 1) * (ys.length - 1) < 2) continue;
		grids.push({ xs, ys });
	}
	return grids.sort((a, b) => (b.ys[0] ?? 0) - (a.ys[0] ?? 0));
}

/** Places each text run in the cell that contains its center and joins the runs of every cell. */
function fillGrid({ xs, ys }: Grid, runs: readonly TextRun[]): DetectedTable {
	const cells: TextRun[][][] = Array.from({ length: ys.length - 1 }, () => Array.from({ length: xs.length - 1 }, () => []));
	for (const run of runs) {
		const column = indexOf(xs, run.x + run.width / 2, 1);
		const row = indexOf(ys, run.y + run.size * 0.3, -1);
		if (column !== null && row !== null) cells[row]?.[column]?.push(run);
	}

	const x1 = xs[0] ?? 0;
	const x2 = xs.at(-1) ?? 0;
	const y1 = ys.at(-1) ?? 0;
	const y2 = ys[0] ?? 0;
	return { bbox: [x1, y1, x2, y2], rows: cells.map(row => row.map(joinRuns)) };
}

/** The index `i` such that `value` lies between `edges[i]` and `edges[i + 1]` (ascending when `direction` is `1`). */
function indexOf(edges: readonly number[], value: number, direction: 1 | -1): number | null {
	for (let index = 0; index < edges.length - 1; index++) {
		const start = (edges[index] ?? 0) * direction;
		const end = (edges[index + 1] ?? 0) * direction;
		if (value * direction >= start && value * direction < end) return index;
	}
	return null;
}

/** Joins runs in reading order: lines top to bottom, runs left to right, spaces between words. */
function joinRuns(runs: readonly TextRun[]): string {
	const sorted = [...runs].sort((a, b) => (Math.abs(a.y - b.y) > a.size / 2 ? b.y - a.y : a.x - b.x));
	let text = '';
	let previous: TextRun | null = null;
	for (const run of sorted) {
		if (previous) {
			const sameLine = Math.abs(previous.y - run.y) <= previous.size / 2;
			const gap = run.x - (previous.x + previous.width);
			if (!sameLine || gap > previous.size * 0.15) text += ' ';
		}
		text += run.text;
		previous = run;
	}
	return text.replace(/\s+/g, ' ').trim();
}

/** Merges collinear segments that overlap or nearly touch. */
function mergeSegments(segments: readonly Segment[]): Segment[] {
	const sorted = [...segments].sort((a, b) => a.at - b.at || a.from - b.from);
	const merged: Segment[] = [];
	for (const segment of sorted) {
		let index = merged.length - 1;
		while (index >= 0 && !touches(merged[index], segment)) index--;
		const match = merged[index];
		if (match) merged[index] = { at: match.at, from: Math.min(match.from, segment.from), to: Math.max(match.to, segment.to) };
		else merged.push(segment);
	}
	return merged;
}

/** Whether `segment` is collinear with `line` and overlaps or nearly touches it. */
function touches(line: Segment | undefined, segment: Segment): boolean {
	return line !== undefined && Math.abs(line.at - segment.at) <= SNAP && segment.from <= line.to + SNAP;
}

function intersects(horizontal: Segment, vertical: Segment): boolean {
	return vertical.at >= horizontal.from - SNAP && vertical.at <= horizontal.to + SNAP && horizontal.at >= vertical.from - SNAP && horizontal.at <= vertical.to + SNAP;
}

/** Sorted distinct values, merging values closer than {@link SNAP}. */
function cluster(values: readonly number[]): number[] {
	const sorted = [...values].sort((a, b) => a - b);
	const clusters: number[][] = [];
	for (const value of sorted) {
		const last = clusters.at(-1);
		if (last && value - (last.at(-1) ?? value) <= SNAP) last.push(value);
		else clusters.push([value]);
	}
	return clusters.map(group => group.reduce((sum, value) => sum + value, 0) / group.length);
}
