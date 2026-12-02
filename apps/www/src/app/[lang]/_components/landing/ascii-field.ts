import { gsap } from 'gsap';
import { loadFont } from '@/lib/load-font';

const GLYPHS = ['[', ']', '.', ':'] as const;
// The flicker redraws a few cells at a time, about twelve times a second.
const FLICKER_SECONDS = 0.08;
const FLICKER_SHARE = 0.012;

type Cell = { readonly glyph: string; readonly alpha: number } | null;

export interface Grid {
	readonly cellHeight: number;
	readonly cellWidth: number;
	readonly cols: number;
	/** How much of each cell the mark covers (0 to 1), row by row; all 0 for plain noise. */
	readonly coverage: Float32Array;
	readonly offsetX: number;
	readonly offsetY: number;
	readonly rows: number;
}

const glyphSize = (width: number) => Math.min(11, Math.max(7, width / 120));
const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? '.';

/** A grid of whole cells centered in `width` × `height`. */
function createGrid(width: number, height: number, cellWidth: number, cellHeight: number): Grid {
	const cols = Math.max(1, Math.floor(width / cellWidth));
	const rows = Math.max(1, Math.floor(height / cellHeight));
	return { cols, rows, cellWidth, cellHeight, offsetX: (width - cols * cellWidth) / 2, offsetY: (height - rows * cellHeight) / 2, coverage: new Float32Array(cols * rows) };
}

/** A random cell: bright inside the mark, soft on its edges, faint and sparse grain elsewhere. */
function randomCell(grid: Grid, index: number): Cell {
	const coverage = grid.coverage[index] ?? 0;
	const roll = Math.random();
	if (coverage > 0.45) return { glyph: randomGlyph(), alpha: roll < 0.1 ? 0.5 : 0.8 + Math.random() * 0.2 };
	if (coverage > 0.12) return { glyph: randomGlyph(), alpha: 0.25 + coverage * 0.6 };
	if (roll > 0.42) return null;
	return { glyph: randomGlyph(), alpha: 0.05 + Math.random() * 0.13 };
}

/** Clears one cell and draws its glyph. The context's font, color and alignment are set by the caller. */
function drawCell(context: CanvasRenderingContext2D, grid: Grid, index: number, cell: Cell) {
	const x = grid.offsetX + ((index % grid.cols) + 0.5) * grid.cellWidth;
	const y = grid.offsetY + (Math.floor(index / grid.cols) + 0.5) * grid.cellHeight;
	context.clearRect(x - grid.cellWidth / 2, y - grid.cellHeight / 2, grid.cellWidth, grid.cellHeight);
	if (!cell || cell.alpha <= 0) return;
	context.globalAlpha = cell.alpha;
	context.fillText(cell.glyph, x, y);
}

interface AsciiFieldOptions {
	/** Its computed font family (the project's mono font) draws the glyphs. */
	readonly canvas: HTMLCanvasElement;
	/** Sized by this element; the canvas fills it. */
	readonly container: HTMLElement;
	/** Fills `grid.coverage` with how much of each cell the mark covers; without it the field is only grain. */
	readonly measureMark?: (grid: Grid) => void;
}

/**
 * Draws a grid of bracket characters into `canvas` and keeps it in step with the container's size, its visibility
 * and the visitor's motion setting: the grain flickers, or stays still with `prefers-reduced-motion: reduce`.
 * Returns the cleanup.
 */
export function mountAsciiField({ container, canvas, measureMark }: AsciiFieldOptions): () => void {
	const context = canvas.getContext('2d');
	if (!context)
		return () => {
			// Nothing was drawn, so there is nothing to clean up.
		};
	const monoFont = getComputedStyle(canvas).fontFamily;
	const media = gsap.matchMedia();
	let unmounted = false;

	// Rebuilt when the visitor changes their motion setting.
	const start = () =>
		media.add({ motion: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' }, ({ conditions }) => {
			const motion = Boolean(conditions?.motion);
			let grid: Grid | null = null;
			let cells: Cell[] = [];
			let sinceFlicker = 0;

			const render = () => {
				// The layout size, not the drawn one: the waitlist scales the container while it zooms.
				const width = container.clientWidth;
				const height = container.clientHeight;
				if (width === 0 || height === 0) return;
				const ratio = window.devicePixelRatio || 1;
				canvas.width = Math.round(width * ratio);
				canvas.height = Math.round(height * ratio);
				context.setTransform(ratio, 0, 0, ratio, 0, 0);

				const font = `${glyphSize(width)}px ${monoFont}`;
				context.font = font;
				const next = createGrid(width, height, context.measureText('[').width, glyphSize(width) * 1.3);
				measureMark?.(next);
				grid = next;

				// Resizing the canvas resets its state, so the text settings go back after it.
				context.font = font;
				context.fillStyle = '#fff';
				context.textAlign = 'center';
				context.textBaseline = 'middle';
				cells = Array.from({ length: next.cols * next.rows }, (_, index) => randomCell(next, index));
				for (const [index, cell] of cells.entries()) drawCell(context, next, index, cell);
			};

			const tick = (_time: number, deltaTime: number) => {
				if (!grid) return;
				sinceFlicker += deltaTime / 1000;
				if (sinceFlicker < FLICKER_SECONDS) return;
				sinceFlicker = 0;
				const changes = Math.max(1, Math.round(cells.length * FLICKER_SHARE));
				for (let change = 0; change < changes; change++) {
					const index = Math.floor(Math.random() * cells.length);
					const cell = randomCell(grid, index);
					cells[index] = cell;
					drawCell(context, grid, index, cell);
				}
			};

			// Observing draws the first frame: the observer reports the current size right away.
			const resizeObserver = new ResizeObserver(render);
			resizeObserver.observe(container);
			// Only spend frames on the flicker while the field is on screen.
			const visibility = new IntersectionObserver(([entry]) => (entry?.isIntersecting && motion ? gsap.ticker.add(tick) : gsap.ticker.remove(tick)));
			visibility.observe(container);

			return () => {
				gsap.ticker.remove(tick);
				visibility.disconnect();
				resizeObserver.disconnect();
			};
		});

	// Glyph widths are measured, so draw only once the mono font is in (or has failed, so the field still shows).
	loadFont(document.fonts, `10px ${monoFont}`).then(() => {
		if (!unmounted) start();
	});

	return () => {
		unmounted = true;
		media.revert();
	};
}
