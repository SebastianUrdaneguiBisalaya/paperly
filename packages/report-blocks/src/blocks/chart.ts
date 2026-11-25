/**
 * The `chart` block: numeric series over shared categories, drawn as a bar,
 * line, area or pie chart. All its data lives in props (`content: "none"`), so
 * the AI reads it as a table.
 *
 * @module
 */

import { defineBlock } from '@useblocknotes/core';
import { z } from 'zod';
import { tableMarkdown } from './table';

/** How a chart is drawn. */
export const CHART_KINDS = ['bar', 'line', 'area', 'pie'] as const;

/** Most categories of a chart. */
export const MAX_CHART_CATEGORIES = 100;

/** Most series of a chart. */
export const MAX_CHART_SERIES = 10;

/** One named series: a value per category. */
export const chartSeriesSchema = z
	.object({
		name: z.string().trim().min(1),
		values: z.array(z.number()).readonly(),
	})
	.readonly();

/** Props of a `chart` block. Every series has one value per category. */
export const chartPropsSchema = z
	.object({
		/** The x-axis labels (or the pie slices). */
		categories: z.array(z.string()).min(1).max(MAX_CHART_CATEGORIES).readonly(),
		kind: z.enum(CHART_KINDS),
		series: z.array(chartSeriesSchema).min(1).max(MAX_CHART_SERIES).readonly(),
		/** Shown above the chart; `null` for none. */
		title: z.string().trim().min(1).nullable(),
	})
	.refine(chart => chart.series.every(series => series.values.length === chart.categories.length), { error: 'Every series must have one value per category.' })
	.readonly();

/** Props of a `chart` block. */
export type ChartProps = z.output<typeof chartPropsSchema>;

/** A chart, e.g. a metric over time taken from the sources. */
export const chartBlock = defineBlock({
	content: 'none',
	schema: chartPropsSchema,
	toMarkdown: block => {
		const { categories, kind, series, title } = block.props;
		const caption = `${kind} chart${title ? `: ${title}` : ''}`;
		const rows = categories.map((category, index) => [category, ...series.map(entry => String(entry.values[index] ?? ''))]);
		return `${caption}\n\n${tableMarkdown(['', ...series.map(entry => entry.name)], rows)}`;
	},
	toText: block => {
		const { categories, series, title } = block.props;
		const lines = series.map(entry => `${entry.name}: ${categories.map((category, index) => `${category} ${entry.values[index] ?? ''}`).join(', ')}`);
		return [title, ...lines].filter(line => line !== null).join('\n');
	},
	type: 'chart',
});
