import type { Grid } from './ascii-field';

// The mask is drawn this many times finer than the grid, so each cell gets a coverage between 0 and 1.
const SUPERSAMPLE = 4;
// Share of the field's smaller side the icon takes.
const ICON_SIZE = 0.4;
// The word is as wide as this share of the icon, and sits this share of the icon below it.
const WORD_WIDTH = 1.15;
const WORD_GAP = 0.16;

interface Bounds {
	readonly height: number;
	readonly width: number;
	readonly x: number;
	readonly y: number;
}

/** The box of the logo's visible pixels: the PNG has wide transparent margins. */
export function opaqueBounds(image: HTMLImageElement): Bounds {
	const canvas = document.createElement('canvas');
	canvas.width = image.naturalWidth;
	canvas.height = image.naturalHeight;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	if (!context) return { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
	context.drawImage(image, 0, 0);
	const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
	let left = width;
	let top = height;
	let right = -1;
	let bottom = -1;
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			if ((data[(y * width + x) * 4 + 3] ?? 0) < 16) continue;
			if (x < left) left = x;
			if (x > right) right = x;
			if (y < top) top = y;
			if (y > bottom) bottom = y;
		}
	}
	if (right < 0) return { x: 0, y: 0, width, height };
	return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

interface MarkOptions {
	/** The logo's visible pixels, from `opaqueBounds`. */
	readonly bounds: Bounds;
	/** The font family the word is drawn with. */
	readonly font: string;
	readonly logo: HTMLImageElement;
	readonly word: string;
}

/**
 * Lays the icon out with the word under it, both centered in the grid, and writes how much of each cell they cover.
 */
export function measureMark(grid: Grid, { logo, bounds, word, font }: MarkOptions) {
	const { cols, rows, cellWidth, cellHeight } = grid;
	const gridWidth = cols * cellWidth;
	const gridHeight = rows * cellHeight;

	const canvas = document.createElement('canvas');
	canvas.width = cols * SUPERSAMPLE;
	canvas.height = rows * SUPERSAMPLE;
	const context = canvas.getContext('2d', { willReadFrequently: true });
	if (!context) return;
	// Draw in CSS pixels; the mask's pixels are not square because the cells aren't.
	context.scale(SUPERSAMPLE / cellWidth, SUPERSAMPLE / cellHeight);

	const iconSize = Math.min(gridWidth, gridHeight) * ICON_SIZE;
	const scale = iconSize / Math.max(bounds.width, bounds.height);
	const iconWidth = bounds.width * scale;
	const iconHeight = bounds.height * scale;

	// The word is measured at a reference size, then scaled to its share of the icon's width.
	const reference = 100;
	context.font = `600 ${reference}px ${font}`;
	const metrics = context.measureText(word);
	const wordScale = (iconWidth * WORD_WIDTH) / (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight);
	const wordWidth = (metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight) * wordScale;
	const wordAscent = metrics.actualBoundingBoxAscent * wordScale;
	const wordHeight = wordAscent + metrics.actualBoundingBoxDescent * wordScale;
	const gap = iconSize * WORD_GAP;

	const top = (gridHeight - (iconHeight + gap + wordHeight)) / 2;
	context.drawImage(logo, bounds.x, bounds.y, bounds.width, bounds.height, (gridWidth - iconWidth) / 2, top, iconWidth, iconHeight);
	context.font = `600 ${reference * wordScale}px ${font}`;
	context.textBaseline = 'alphabetic';
	context.fillText(word, (gridWidth - wordWidth) / 2 + metrics.actualBoundingBoxLeft * wordScale, top + iconHeight + gap + wordAscent);

	const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
	const samples = SUPERSAMPLE * SUPERSAMPLE * 255;
	for (let row = 0; row < rows; row++) {
		for (let col = 0; col < cols; col++) {
			let sum = 0;
			for (let y = 0; y < SUPERSAMPLE; y++) {
				for (let x = 0; x < SUPERSAMPLE; x++) sum += data[((row * SUPERSAMPLE + y) * canvas.width + col * SUPERSAMPLE + x) * 4 + 3] ?? 0;
			}
			grid.coverage[row * cols + col] = sum / samples;
		}
	}
}
