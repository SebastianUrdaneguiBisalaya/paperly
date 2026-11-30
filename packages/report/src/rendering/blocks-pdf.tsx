/**
 * PDF renders of the report blocks, on top of the `@paperly/report-blocks`
 * definitions. Headings and paragraphs use the `@useblocknotes/pdf` renders;
 * tables are drawn as tables, charts with SVG (`chart/`), and citations as
 * small gray text after a space (`[Document, p. 3]`).
 *
 * @module
 */

import { type Block, type ChartProps, type CitationProps, chartBlock, citationInline, type TableProps, tableBlock } from '@paperly/report-blocks';
import { Text, View } from '@react-pdf/renderer';
import { defineInline } from '@useblocknotes/core';
import { headingPdf, type PdfBlockDefinition, type PdfInlineDefinition, type PdfStyle, paragraphPdf, usePdfRender } from '@useblocknotes/pdf';
import type { ReactNode } from 'react';
import { ChartPdf } from './chart/chart-pdf';

const citationStyle: PdfStyle = { color: '#71717a', fontSize: 8 };
const cellStyle: PdfStyle = { borderColor: '#d4d4d8', borderRightWidth: 1, flex: 1, paddingHorizontal: 4, paddingVertical: 3 };
const rowStyle: PdfStyle = { borderBottomWidth: 1, borderColor: '#d4d4d8', flexDirection: 'row' };

function DataTable({ columns, rows }: { readonly columns: readonly string[]; readonly rows: readonly (readonly string[])[] }) {
	const { styles } = usePdfRender();
	return (
		<View style={{ borderColor: '#d4d4d8', borderLeftWidth: 1, borderTopWidth: 1, marginBottom: 8 }}>
			{[columns, ...rows].map((row, rowIndex) => (
				// Rows have no id; their position is stable while rendering.
				// biome-ignore lint/suspicious/noArrayIndexKey: static PDF output
				<View key={rowIndex} style={rowStyle} wrap={false}>
					{row.map((cell, cellIndex) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: static PDF output
						<Text key={cellIndex} style={[styles.paragraph, cellStyle, rowIndex === 0 ? { fontWeight: 'bold' } : {}]}>
							{cell}
						</Text>
					))}
				</View>
			))}
		</View>
	);
}

function TablePdf({ props }: { readonly props: TableProps }) {
	return <DataTable columns={props.columns} rows={props.rows} />;
}

/** `table` with its PDF render. */
export const tablePdf: PdfBlockDefinition = { ...tableBlock, toPdf: (block: Block<'table', TableProps>) => <TablePdf props={block.props} /> };

/** `chart` with its PDF render: drawn as a bar, line, area or pie chart. */
export const chartPdf: PdfBlockDefinition = { ...chartBlock, toPdf: (block: Block<'chart', ChartProps>) => <ChartPdf props={block.props} /> };

/** Every report block type with its PDF render. */
export const REPORT_PDF_BLOCKS: readonly PdfBlockDefinition[] = [headingPdf, paragraphPdf, tablePdf, chartPdf];

/** `citation` with its PDF render: its text, smaller and gray, after a space. */
export const citationPdf = defineInline<'citation', CitationProps, ReactNode>({
	...citationInline,
	toPdf: node => <Text style={citationStyle}> {citationInline.toText(node)}</Text>,
});

/** Every report inline type with its PDF render. */
export const REPORT_PDF_INLINES: readonly PdfInlineDefinition[] = [citationPdf];
