import { describe, expect, test } from 'bun:test';
import { areaPoints, axisLabel, barRects, categoryX, linePoints, PLOT, pieSlices, valueScale } from './geometry';

describe('valueScale', () => {
	test('always includes zero and maps the range to the plot', () => {
		const scale = valueScale([10, 40]);
		expect(scale.min).toBe(0);
		expect(scale.max).toBe(40);
		expect(scale.y(0)).toBe(PLOT.bottom);
		expect(scale.y(40)).toBe(PLOT.top);
	});

	test('handles negative values and an empty or flat series', () => {
		expect(valueScale([-5, 5]).y(0)).toBe((PLOT.top + PLOT.bottom) / 2);
		expect(Number.isFinite(valueScale([]).y(0))).toBe(true);
	});
});

describe('barRects', () => {
	test('draws bars proportional to their values, grouped by category', () => {
		const scale = valueScale([10, 20, 5, 15]);
		const bars = barRects(
			[
				[10, 20],
				[5, 15],
			],
			scale
		);
		expect(bars).toHaveLength(4);
		const [first, second] = bars;
		expect((second?.height ?? 0) / (first?.height ?? 1)).toBeCloseTo(2);
		expect(bars.filter(bar => bar.seriesIndex === 1)).toHaveLength(2);
	});

	test('draws negative bars below the zero line', () => {
		const scale = valueScale([-10, 10]);
		const [negative] = barRects([[-10]], scale);
		expect(negative?.y).toBeCloseTo(scale.y(0));
	});
});

describe('lines and areas', () => {
	test('puts one point per category at its center', () => {
		const points = linePoints([1, 2, 3], valueScale([1, 2, 3])).split(' ');
		expect(points).toHaveLength(3);
		expect(Number(points[1]?.split(',')[0])).toBeCloseTo(categoryX(1, 3), 1);
	});

	test('closes an area along the zero line', () => {
		expect(areaPoints([1, 2], valueScale([1, 2])).split(' ')).toHaveLength(4);
	});
});

describe('pieSlices', () => {
	test('draws one slice per positive value', () => {
		const slices = pieSlices([3, 0, 1, -2], 100, 100, 50);
		expect(slices.map(slice => slice.categoryIndex)).toEqual([0, 2]);
		expect(slices[0]?.d).toContain(' 1 1 ');
	});

	test('draws a single value as a full circle and nothing without positive values', () => {
		expect(pieSlices([5], 100, 100, 50)[0]?.d).toContain('A 50 50 0 1 1');
		expect(pieSlices([0, -1], 100, 100, 50)).toEqual([]);
	});
});

describe('axisLabel', () => {
	test('keeps labels short', () => {
		expect(axisLabel(1500)).toBe('1.5k');
		expect(axisLabel(2_000_000)).toBe('2M');
		expect(axisLabel(0.125)).toBe('0.13');
	});
});
