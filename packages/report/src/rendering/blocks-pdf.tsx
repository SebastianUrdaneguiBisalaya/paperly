/**
 * PDF renders of the report blocks, on top of the `@paperly/report-blocks`
 * definitions. Headings and paragraphs use the `@useblocknotes/pdf` renders;
 * citations fall back to their text (`[Document, p. 3]`).
 *
 * @module
 */

import { type Block, type ChartProps, chartBlock, citationInline, type TableProps, tableBlock } from '@paperly/report-blocks';
import { Text, View } from '@react-pdf/renderer';
import { headingPdf, type PdfBlockDefinition, type PdfInlineDefinition, type PdfStyle, paragraphPdf, usePdfRender } from '@useblocknotes/pdf';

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

/** A chart is exported as its caption and its data as a table. */
function ChartPdf({ props }: { readonly props: ChartProps }) {
	const { styles } = usePdfRender();
	const rows = props.categories.map((category, index) => [category, ...props.series.map(series => String(series.values[index] ?? ''))]);
	return (
		<View>
			{props.title ? <Text style={[styles.paragraph, { fontWeight: 'bold' }]}>{props.title}</Text> : null}
			<DataTable columns={['', ...props.series.map(series => series.name)]} rows={rows} />
		</View>
	);
}

/** `table` with its PDF render. */
export const tablePdf: PdfBlockDefinition = { ...tableBlock, toPdf: (block: Block<'table', TableProps>) => <TablePdf props={block.props} /> };

/** `chart` with its PDF render. */
export const chartPdf: PdfBlockDefinition = { ...chartBlock, toPdf: (block: Block<'chart', ChartProps>) => <ChartPdf props={block.props} /> };

/** Every report block type with its PDF render. */
export const REPORT_PDF_BLOCKS: readonly PdfBlockDefinition[] = [headingPdf, paragraphPdf, tablePdf, chartPdf];

/** Every report inline type; `citation` falls back to its text. */
export const REPORT_PDF_INLINES: readonly PdfInlineDefinition[] = [citationInline];
