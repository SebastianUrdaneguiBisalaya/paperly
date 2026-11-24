import { describe, expect, test } from 'bun:test';
import { PdfDocument } from '../document/document';
import { buildPdf, type FixturePage } from '../testing/fixtures';
import type { PdfTable } from '../types';
import { findGrids } from './detect-tables';

async function tablesOf(...pages: FixturePage[]): Promise<PdfTable[]> {
	const opened = await PdfDocument.open(buildPdf(pages));
	if (!opened.ok) throw opened.error;
	const tables: PdfTable[] = [];
	const result = await opened.data.eachTable(table => {
		tables.push(table);
	});
	await opened.data.close();
	if (!result.ok) throw result.error;
	return tables;
}

describe('eachTable', () => {
	test('detects a ruled table and fills its cells', async () => {
		const tables = await tablesOf({
			table: [
				['Name', 'Amount', 'Status'],
				['Invoice 1', '120.50', 'Paid'],
				['Invoice 2', '', 'Due soon'],
			],
		});

		expect(tables).toHaveLength(1);
		expect(tables[0]?.rows).toEqual([
			['Name', 'Amount', 'Status'],
			['Invoice 1', '120.50', 'Paid'],
			['Invoice 2', '', 'Due soon'],
		]);
		expect(tables[0]?.bbox).toEqual([72, 528, 432, 600]);
		expect([tables[0]?.pageNumber, tables[0]?.index]).toEqual([1, 0]);
	});

	test('ignores text outside the table and pages without tables', async () => {
		const tables = await tablesOf({ text: 'Plain paragraph' }, { table: [['a', 'b']], text: 'Heading above' });

		expect(tables.map(table => [table.pageNumber, table.rows])).toEqual([[2, [['a', 'b']]]]);
	});

	test('does not treat a single framed box as a table', async () => {
		expect(await tablesOf({ box: 'Note in a box' })).toEqual([]);
	});
});

describe('findGrids', () => {
	test('merges split and doubled lines, including thin filled bars', () => {
		const grids = findGrids({
			horizontal: [
				{ at: 100, from: 0, to: 50 },
				{ at: 100, from: 50, to: 100 },
				{ at: 50, from: 0, to: 100 },
				{ at: 50.8, from: 0, to: 100 },
				{ at: 0, from: 0, to: 100 },
			],
			vertical: [
				{ at: 0, from: 0, to: 100 },
				{ at: 100, from: 0, to: 100 },
			],
		});

		expect(grids).toHaveLength(1);
		expect(grids[0]?.xs).toEqual([0, 100]);
		expect(grids[0]?.ys.map(Math.round)).toEqual([100, 50, 0]);
	});

	test('separates tables that do not touch', () => {
		const box = (top: number) => ({
			horizontal: [0, 20, 40].map(offset => ({ at: top - offset, from: 0, to: 100 })),
			vertical: [0, 100].map(at => ({ at, from: top - 40, to: top })),
		});
		const upper = box(700);
		const lower = box(300);
		const grids = findGrids({ horizontal: [...lower.horizontal, ...upper.horizontal], vertical: [...lower.vertical, ...upper.vertical] });

		expect(grids.map(grid => grid.ys[0])).toEqual([700, 300]);
	});
});
