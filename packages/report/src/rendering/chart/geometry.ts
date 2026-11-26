/**
 * Chart geometry for the PDF, as pure functions: value scales, bar
 * rectangles, line points and pie slices in SVG user units.
 *
 * @module
 */

/** Width of a chart in PDF points. */
export const CHART_WIDTH = 440;

/** Height of a chart's drawing in PDF points (without title and legend). */
export const CHART_HEIGHT = 170;

/** The plot area inside the drawing, leaving room for the axis labels. */
export const PLOT: Readonly<{ bottom: number; left: number; right: number; top: number }> = { bottom: CHART_HEIGHT - 22, left: 40, right: CHART_WIDTH - 8, top: 10 };

/** Share of each category band taken by its bars. */
const BAR_GROUP_SHARE = 0.7;

/** Maps values to vertical positions; 0 is always inside the range. */
export interface ValueScale {
	readonly max: number;
	readonly min: number;
	y(value: number): number;
}

/** A bar of a series in a category. */
export interface BarRect {
	readonly height: number;
	readonly seriesIndex: number;
	readonly width: number;
	readonly x: number;
	readonly y: number;
}

/** A pie slice as an SVG path. */
export interface PieSlice {
	readonly categoryIndex: number;
	readonly d: string;
}

/**
 * The vertical scale of every value of a chart, from `bottom` (lowest) to `top` (highest).
 *
 * @param values - Every value of every series.
 * @param top - The highest y position.
 * @param bottom - The lowest y position.
 */
export function valueScale(values: readonly number[], top: number = PLOT.top, bottom: number = PLOT.bottom): ValueScale {
	const min = Math.min(0, ...values);
	const max = Math.max(0, ...values);
	const span = max - min || 1;
	return { max: max === min ? min + 1 : max, min, y: value => bottom - ((value - min) / span) * (bottom - top) };
}

/**
 * The horizontal center of a category.
 *
 * @param index - The category, from 0.
 * @param count - How many categories there are.
 */
export function categoryX(index: number, count: number): number {
	return PLOT.left + ((index + 0.5) * (PLOT.right - PLOT.left)) / count;
}

/**
 * The bars of every series, grouped by category; negative values go below the zero line.
 *
 * @param series - The values of each series, one per category.
 * @param scale - The scale of every value.
 */
export function barRects(series: readonly (readonly number[])[], scale: ValueScale): readonly BarRect[] {
	const count = series[0]?.length ?? 0;
	if (count === 0 || series.length === 0) return [];
	const band = (PLOT.right - PLOT.left) / count;
	const width = (band * BAR_GROUP_SHARE) / series.length;
	const zero = scale.y(0);
	return series.flatMap((values, seriesIndex) =>
		values.map((value, index) => {
			const x = categoryX(index, count) - (band * BAR_GROUP_SHARE) / 2 + seriesIndex * width;
			const y = scale.y(value);
			return { height: Math.abs(zero - y), seriesIndex, width, x, y: Math.min(y, zero) };
		})
	);
}

/**
 * The points of a line, as an SVG `points` attribute.
 *
 * @param values - One value per category.
 * @param scale - The scale of every value.
 */
export function linePoints(values: readonly number[], scale: ValueScale): string {
	return values.map((value, index) => `${round(categoryX(index, values.length))},${round(scale.y(value))}`).join(' ');
}

/**
 * The polygon of an area: the line, closed along the zero line.
 *
 * @param values - One value per category.
 * @param scale - The scale of every value.
 */
export function areaPoints(values: readonly number[], scale: ValueScale): string {
	if (values.length === 0) return '';
	const zero = round(scale.y(0));
	const first = round(categoryX(0, values.length));
	const last = round(categoryX(values.length - 1, values.length));
	return `${first},${zero} ${linePoints(values, scale)} ${last},${zero}`;
}

/**
 * The slices of a pie, clockwise from the top. Values that are not positive get no slice.
 *
 * @param values - One value per category.
 * @param cx - The center's x.
 * @param cy - The center's y.
 * @param radius - The radius.
 */
export function pieSlices(values: readonly number[], cx: number, cy: number, radius: number): readonly PieSlice[] {
	const total = values.reduce((sum, value) => sum + Math.max(0, value), 0);
	if (total <= 0) return [];
	const positive = values.filter(value => value > 0).length;
	let angle = -Math.PI / 2;
	return values.flatMap((value, categoryIndex) => {
		if (value <= 0) return [];
		if (positive === 1) {
			// A single slice is the whole circle, drawn as two half arcs.
			const d = `M ${round(cx)} ${round(cy - radius)} A ${radius} ${radius} 0 1 1 ${round(cx)} ${round(cy + radius)} A ${radius} ${radius} 0 1 1 ${round(cx)} ${round(cy - radius)} Z`;
			return [{ categoryIndex, d }];
		}
		const sweep = (value / total) * Math.PI * 2;
		const start = point(cx, cy, radius, angle);
		angle += sweep;
		const end = point(cx, cy, radius, angle);
		const large = sweep > Math.PI ? 1 : 0;
		return [{ categoryIndex, d: `M ${round(cx)} ${round(cy)} L ${start} A ${radius} ${radius} 0 ${large} 1 ${end} Z` }];
	});
}

/**
 * A compact axis label: at most two decimals, thousands as `k` and millions as `M`.
 *
 * @param value - The value.
 */
export function axisLabel(value: number): string {
	const size = Math.abs(value);
	if (size >= 1_000_000) return `${trim(value / 1_000_000)}M`;
	if (size >= 1000) return `${trim(value / 1000)}k`;
	return trim(value);
}

function point(cx: number, cy: number, radius: number, angle: number): string {
	return `${round(cx + radius * Math.cos(angle))} ${round(cy + radius * Math.sin(angle))}`;
}

function round(value: number): number {
	return Math.round(value * 100) / 100;
}

function trim(value: number): string {
	return String(Number(value.toFixed(2)));
}
