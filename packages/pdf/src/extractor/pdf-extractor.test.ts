import { describe, expect, test } from 'bun:test';
import type { ExtractedUnit } from '@paperly/blocks';
import { buildPdf } from '../testing/fixtures';
import { pdfExtractor } from './pdf-extractor';

describe('pdfExtractor', () => {
	test('handles PDFs', () => {
		expect(pdfExtractor.contentTypes).toEqual(['application/pdf']);
	});

	test('delivers one unit per page: blocks for digital pages, a render for scanned ones', async () => {
		const data = buildPdf([{ text: 'A digital page with real text.' }, { imageCoverage: 1 }, { figure: { height: 100, width: 100, x: 72, y: 400 }, text: 'Text and a chart.' }]);
		const units: ExtractedUnit[] = [];
		const result = await pdfExtractor.extract({ data }, unit => {
			units.push(unit);
		});

		expect(result.ok && result.data.unitCount).toBe(3);
		expect(units.map(unit => [unit.unit, unit.blocks.map(block => block.type), unit.needsVision === null, unit.assets.map(asset => asset.id)])).toEqual([
			[1, ['paragraph'], true, []],
			[2, [], false, []],
			[3, ['paragraph', 'figure'], true, ['p3-i0']],
		]);
		expect([...(units[1]?.needsVision?.subarray(0, 4) ?? [])]).toEqual([0x89, 0x50, 0x4e, 0x47]);
	});

	test('awaits each unit before extracting the next one', async () => {
		const order: string[] = [];
		await pdfExtractor.extract({ data: buildPdf([{ text: 'one' }, { text: 'two' }]) }, async unit => {
			order.push(`start ${unit.unit}`);
			await Bun.sleep(5);
			order.push(`end ${unit.unit}`);
		});

		expect(order).toEqual(['start 1', 'end 1', 'start 2', 'end 2']);
	});

	test('maps errors to the shared codes', async () => {
		const invalid = await pdfExtractor.extract({ data: new TextEncoder().encode('not a pdf') }, () => undefined);
		expect(!invalid.ok && invalid.error.code).toBe('invalid_document');

		const badSource = await pdfExtractor.extract({ data: new Uint8Array() }, () => undefined);
		expect(!badSource.ok && badSource.error.code).toBe('validation_error');

		const failing = await pdfExtractor.extract({ data: buildPdf([{ text: 'page' }]) }, () => {
			throw new Error('storage down');
		});
		expect(!failing.ok && failing.error.code).toBe('callback_error');
		expect(!failing.ok && failing.error.cause instanceof Error && failing.error.cause.message).toBe('storage down');
	});
});
