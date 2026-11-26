import { describe, expect, test } from 'bun:test';
import { toViewportRect } from './viewport-rect';

describe('toViewportRect', () => {
	test('flips the y axis of a US Letter page at scale 1', () => {
		// pdf.js transform of a 612×792 page at scale 1, no rotation.
		expect(toViewportRect([72, 692, 540, 720], [1, 0, 0, -1, 0, 792])).toEqual({ height: 28, left: 72, top: 72, width: 468 });
	});

	test('applies the scale', () => {
		expect(toViewportRect([10, 10, 20, 30], [2, 0, 0, -2, 0, 200])).toEqual({ height: 40, left: 20, top: 140, width: 20 });
	});

	test('handles a page rotated 90 degrees', () => {
		// Rotation 90: x' = y, y' = x.
		expect(toViewportRect([10, 20, 30, 60], [0, 1, 1, 0, 0, 0])).toEqual({ height: 20, left: 20, top: 10, width: 40 });
	});
});
