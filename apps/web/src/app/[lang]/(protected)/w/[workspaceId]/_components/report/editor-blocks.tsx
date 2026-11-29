'use client';

import { useTranslation } from '@paperly/i18n/react';
import { type BlockProps, chartBlock, chartPropsSchema, citationInline, citationPropsSchema, tableBlock, tablePropsSchema } from '@paperly/report-blocks';
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '@paperly/ui/components/chart';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@paperly/ui/components/hover-card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@paperly/ui/components/table';
import { heading, paragraph, type ReactBlockDefinition, type ReactInlineDefinition } from '@useblocknotes/react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from 'recharts';

/**
 * The report blocks with their React renders for the editor: headings and
 * paragraphs are edited by hand; tables and charts are shown read-only and
 * changed through the AI; citations link to the cited page.
 */
export const EDITOR_BLOCKS: readonly ReactBlockDefinition[] = [
	heading,
	paragraph,
	{ ...tableBlock, render: ({ block }) => <TableView props={block.props} /> },
	{ ...chartBlock, render: ({ block }) => <ChartView props={block.props} /> },
];

/** The inline elements of a report with their React renders. */
export const EDITOR_INLINES: readonly ReactInlineDefinition[] = [{ ...citationInline, render: ({ node }) => <CitationChip props={node.props} /> }];

/** Props of a block or inline render: validated by the editor, parsed again here for their types. */
interface RenderProps {
	readonly props: BlockProps;
}

/** A table block. */
function TableView({ props }: RenderProps) {
	const parsed = tablePropsSchema.safeParse(props);
	if (!parsed.success) return null;
	const { columns, rows } = parsed.data;
	return (
		<div className='my-2' contentEditable={false}>
			<Table>
				<TableHeader>
					<TableRow>
						{columns.map((column, index) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: columns have no id and may repeat
							<TableHead key={index}>{column}</TableHead>
						))}
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.map((row, rowIndex) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: rows have no id
						<TableRow key={rowIndex}>
							{row.map((cell, cellIndex) => (
								// biome-ignore lint/suspicious/noArrayIndexKey: cells have no id
								<TableCell key={cellIndex}>{cell}</TableCell>
							))}
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}

const CHART_COLORS = 5;

/** A chart block: bars, lines, areas or a pie of its series. */
function ChartView({ props }: RenderProps) {
	const parsed = chartPropsSchema.safeParse(props);
	if (!parsed.success) return null;
	const { categories, kind, series, title } = parsed.data;
	const config: ChartConfig = Object.fromEntries(series.map((entry, index) => [`s${index}`, { color: `var(--chart-${(index % CHART_COLORS) + 1})`, label: entry.name }]));
	const data = categories.map((category, index) => ({ category, ...Object.fromEntries(series.map((entry, serie) => [`s${serie}`, entry.values[index] ?? 0])) }));
	const keys = series.map((_, index) => `s${index}`);

	return (
		<figure className='my-2 flex flex-col gap-2' contentEditable={false}>
			{title ? <figcaption className='font-medium text-sm'>{title}</figcaption> : null}
			<ChartContainer className='max-h-80 w-full' config={config}>
				{kind === 'pie' ? (
					<PieChart>
						<ChartTooltip content={<ChartTooltipContent nameKey='category' />} />
						<Pie data={data} dataKey='s0' nameKey='category'>
							{categories.map((category, index) => (
								<Cell fill={`var(--chart-${(index % CHART_COLORS) + 1})`} key={category} />
							))}
						</Pie>
					</PieChart>
				) : kind === 'line' ? (
					<LineChart data={data}>
						<CartesianGrid vertical={false} />
						<XAxis dataKey='category' tickLine={false} />
						<YAxis tickLine={false} width={40} />
						<ChartTooltip content={<ChartTooltipContent />} />
						<ChartLegend content={<ChartLegendContent />} />
						{keys.map(key => (
							<Line dataKey={key} dot={false} key={key} stroke={`var(--color-${key})`} type='monotone' />
						))}
					</LineChart>
				) : kind === 'area' ? (
					<AreaChart data={data}>
						<CartesianGrid vertical={false} />
						<XAxis dataKey='category' tickLine={false} />
						<YAxis tickLine={false} width={40} />
						<ChartTooltip content={<ChartTooltipContent />} />
						<ChartLegend content={<ChartLegendContent />} />
						{keys.map(key => (
							<Area dataKey={key} fill={`var(--color-${key})`} fillOpacity={0.3} key={key} stroke={`var(--color-${key})`} type='monotone' />
						))}
					</AreaChart>
				) : (
					<BarChart data={data}>
						<CartesianGrid vertical={false} />
						<XAxis dataKey='category' tickLine={false} />
						<YAxis tickLine={false} width={40} />
						<ChartTooltip content={<ChartTooltipContent />} />
						<ChartLegend content={<ChartLegendContent />} />
						{keys.map(key => (
							<Bar dataKey={key} fill={`var(--color-${key})`} key={key} radius={4} />
						))}
					</BarChart>
				)}
			</ChartContainer>
		</figure>
	);
}

/** A citation: the document and page, linking to the cited page in the workspace viewer. */
function CitationChip({ props }: RenderProps) {
	const { t } = useTranslation();
	const params = useParams();
	const parsed = citationPropsSchema.safeParse(props);
	if (!parsed.success || typeof params.workspaceId !== 'string') return null;
	const { blockIds, documentId, documentName, page } = parsed.data;
	const search = new URLSearchParams({ blocks: blockIds.join(','), doc: documentId, docs: documentId, page: String(page) });

	return (
		<HoverCard>
			<HoverCardTrigger
				render={<span className='mx-0.5 inline-flex h-4 items-center rounded bg-muted px-1 align-super font-medium text-[0.65rem] text-muted-foreground' contentEditable={false} />}
			>
				{documentName}, {page}
			</HoverCardTrigger>
			<HoverCardContent className='flex w-64 flex-col gap-1 text-sm'>
				{/* Names like `REPORT_2024_FINAL.pdf` have no spaces, so they may break anywhere to stay inside the popover. */}
				<span className='font-medium [overflow-wrap:anywhere]'>{documentName}</span>
				<span className='text-muted-foreground'>{t('app.reports.editor.citation.page', { page })}</span>
				<Link className='text-primary underline-offset-4 hover:underline' href={`/w/${params.workspaceId}?${search.toString()}`}>
					{t('app.reports.editor.citation.open')}
				</Link>
			</HoverCardContent>
		</HoverCard>
	);
}
