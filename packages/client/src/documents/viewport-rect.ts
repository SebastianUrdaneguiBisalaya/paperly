/**
 * Placing highlight boxes on a page rendered by pdf.js.
 *
 * @module
 */

/** A box on the rendered page, in CSS pixels from its top-left corner. */
export interface ViewportRect {
	readonly height: number;
	readonly left: number;
	readonly top: number;
	readonly width: number;
}

/**
 * Places a block's `[x1, y1, x2, y2]` (PDF points, origin at the bottom-left)
 * on the rendered page, with the viewport's transform `[a, b, c, d, e, f]`
 * (it accounts for the scale, the rotation and the page's own origin).
 *
 * @param bbox - The block's bounding box.
 * @param transform - `PageViewport.transform` of pdf.js.
 */
export function toViewportRect(bbox: readonly [number, number, number, number], transform: readonly number[]): ViewportRect {
	const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = transform;
	const point = (x: number, y: number) => [a * x + c * y + e, b * x + d * y + f] as const;
	const [x1, y1] = point(bbox[0], bbox[1]);
	const [x2, y2] = point(bbox[2], bbox[3]);
	return { height: Math.abs(y2 - y1), left: Math.min(x1, x2), top: Math.min(y1, y2), width: Math.abs(x2 - x1) };
}
