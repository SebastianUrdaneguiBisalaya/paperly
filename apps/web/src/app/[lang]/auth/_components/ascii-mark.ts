import type { Grid } from './ascii-field';

// The mask is drawn this many times finer than the grid, so each cell gets a coverage between 0 and 1.
const SUPERSAMPLE = 4;
// Share of the field's smaller side the logo takes.
const MAX_SIZE = 0.62;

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

/** Lays the logo out in the middle of the grid and writes how much of each cell its opaque pixels cover. */
export function measureLogo(grid: Grid, logo: HTMLImageElement, bounds: Bounds) {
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

	const scale = (Math.min(gridWidth, gridHeight) * MAX_SIZE) / Math.max(bounds.width, bounds.height);
	const width = bounds.width * scale;
	const height = bounds.height * scale;
	context.drawImage(logo, bounds.x, bounds.y, bounds.width, bounds.height, (gridWidth - width) / 2, (gridHeight - height) / 2, width, height);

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
