/**
 * The `table` block: a header row and data rows, every cell plain text. All its
 * data lives in props (`content: "none"`).
 *
 * @module
 */

import { defineBlock } from '@useblocknotes/core';
import { z } from 'zod';

/** Most columns of a table. */
export const MAX_TABLE_COLUMNS = 20;

/** Most data rows of a table. */
export const MAX_TABLE_ROWS = 500;

/** Props of a `table` block. Every row has one cell per column. */
export const tablePropsSchema = z
	.object({
		/** Header cells, in order. */
		columns: z.array(z.string()).min(1).max(MAX_TABLE_COLUMNS).readonly(),
		/** Data rows, each with one cell per column. */
		rows: z.array(z.array(z.string()).readonly()).max(MAX_TABLE_ROWS).readonly(),
	})
	.refine(table => table.rows.every(row => row.length === table.columns.length), { error: 'Every row must have one cell per column.' })
	.readonly();

/** Props of a `table` block. */
export type TableProps = z.output<typeof tablePropsSchema>;

/** A table, e.g. figures compared across documents. */
export const tableBlock = defineBlock({
	content: 'none',
	schema: tablePropsSchema,
	toMarkdown: block => tableMarkdown(block.props.columns, block.props.rows),
	toText: block => [block.props.columns, ...block.props.rows].map(row => row.join(' | ')).join('\n'),
	type: 'table',
});

/**
 * A Markdown table. Pipes are escaped and line breaks become spaces, so every
 * cell stays in its column.
 *
 * @param columns - Header cells.
 * @param rows - Data rows.
 */
export function tableMarkdown(columns: readonly string[], rows: readonly (readonly string[])[]): string {
	const line = (cells: readonly string[]): string => `| ${cells.map(escapeCell).join(' | ')} |`;
	return [line(columns), line(columns.map(() => '---')), ...rows.map(line)].join('\n');
}

function escapeCell(cell: string): string {
	return cell.replaceAll('|', '\\|').replaceAll(/\r?\n/g, ' ');
}
