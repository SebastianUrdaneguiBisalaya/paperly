/**
 * The PDF render of a `chart` block, drawn with react-pdf SVG primitives:
 * bar, line, area and pie charts, with a title, axis labels and a legend.
 *
 * @module
 */

import type { ChartProps } from '@paperly/report-blocks';
import { G, Line, Path, Polygon, Polyline, Rect, Svg, Text, View } from '@react-pdf/renderer';
import { usePdfRender } from '@useblocknotes/pdf';
import type { ReactNode } from 'react';
import { areaPoints, axisLabel, barRects, CHART_HEIGHT, CHART_WIDTH, categoryX, linePoints, PLOT, pieSlices, valueScale } from './geometry';

/** One color per series (or per pie slice), repeated past the end. */
export const CHART_COLORS = ['#2563eb', '#f97316', '#16a34a', '#dc2626', '#9333ea', '#0891b2', '#ca8a04', '#db2777', '#4b5563', '#65a30d'];

const AXIS_COLOR = '#a1a1aa';
const LABEL_COLOR = '#52525b';
const LABEL_SIZE = 7;

/** A bar, line, area or pie chart. */
export function ChartPdf({ props }: { readonly props: ChartProps }): ReactNode {
	const { styles } = usePdfRender();
	const pie = props.kind === 'pie';
	const legend = pie ? props.categories : props.series.length > 1 ? props.series.map(series => series.name) : [];
	return (
		<View style={{ marginBottom: 10 }} wrap={false}>
			{props.title ? <Text style={[styles.paragraph, { fontWeight: 'bold', marginBottom: 4 }]}>{props.title}</Text> : null}
			<Svg height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`} width={CHART_WIDTH}>
				{pie ? <PieChart values={props.series[0]?.values ?? []} /> : <AxisChart props={props} />}
			</Svg>
			{legend.length > 0 ? <Legend names={legend} /> : null}
		</View>
	);
}

function AxisChart({ props }: { readonly props: ChartProps }): ReactNode {
	const scale = valueScale(props.series.flatMap(series => series.values));
	const zero = scale.y(0);
	const ticks = [...new Set([scale.max, 0, scale.min])];
	const count = props.categories.length;
	return (
		<G>
			{ticks.map(tick => (
				<G key={`tick-${tick}`}>
					<Line stroke={AXIS_COLOR} strokeDasharray={tick === 0 ? undefined : '2,2'} strokeWidth={0.5} x1={PLOT.left} x2={PLOT.right} y1={scale.y(tick)} y2={scale.y(tick)} />
					<Text fill={LABEL_COLOR} style={{ fontSize: LABEL_SIZE }} textAnchor='end' x={PLOT.left - 4} y={scale.y(tick) + 2}>
						{axisLabel(tick)}
					</Text>
				</G>
			))}
			<Line stroke={AXIS_COLOR} strokeWidth={0.5} x1={PLOT.left} x2={PLOT.left} y1={PLOT.top} y2={PLOT.bottom} />
			{props.kind === 'bar'
				? barRects(
						props.series.map(series => series.values),
						scale
					).map(bar => <Rect fill={color(bar.seriesIndex)} height={bar.height} key={`bar-${bar.seriesIndex}-${bar.x}`} width={bar.width} x={bar.x} y={bar.y} />)
				: props.series.map((series, index) =>
						props.kind === 'area' ? (
							<G key={series.name}>
								<Polygon fill={color(index)} fillOpacity={0.25} points={areaPoints(series.values, scale)} />
								<Polyline fill='none' points={linePoints(series.values, scale)} stroke={color(index)} strokeWidth={1.5} />
							</G>
						) : (
							<Polyline fill='none' key={series.name} points={linePoints(series.values, scale)} stroke={color(index)} strokeWidth={1.5} />
						)
					)}
			<Line stroke={AXIS_COLOR} strokeWidth={0.75} x1={PLOT.left} x2={PLOT.right} y1={zero} y2={zero} />
			{props.categories.map((category, index) => (
				<Text fill={LABEL_COLOR} key={`category-${category}-${categoryX(index, count)}`} style={{ fontSize: LABEL_SIZE }} textAnchor='middle' x={categoryX(index, count)} y={PLOT.bottom + 12}>
					{category}
				</Text>
			))}
		</G>
	);
}

function PieChart({ values }: { readonly values: readonly number[] }): ReactNode {
	const radius = (CHART_HEIGHT - 20) / 2;
	return (
		<G>
			{pieSlices(values, CHART_WIDTH / 2, CHART_HEIGHT / 2, radius).map(slice => (
				<Path d={slice.d} fill={color(slice.categoryIndex)} key={`slice-${slice.categoryIndex}`} stroke='#ffffff' strokeWidth={1} />
			))}
		</G>
	);
}

function Legend({ names }: { readonly names: readonly string[] }): ReactNode {
	return (
		<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
			{names.map((name, index) => (
				<View key={`legend-${name}-${color(index)}`} style={{ alignItems: 'center', flexDirection: 'row', gap: 3 }}>
					<View style={{ backgroundColor: color(index), height: 7, width: 7 }} />
					<Text style={{ color: LABEL_COLOR, fontSize: 8 }}>{name}</Text>
				</View>
			))}
		</View>
	);
}

function color(index: number): string {
	return CHART_COLORS[index % CHART_COLORS.length] ?? '#2563eb';
}
