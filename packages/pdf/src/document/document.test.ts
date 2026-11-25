import { describe, expect, test } from 'bun:test';
import { buildPdf } from '../testing/fixtures';
import { PdfDocument } from './document';

async function open(...pages: Parameters<typeof buildPdf>[0]) {
	const opened = await PdfDocument.open(buildPdf(pages));
	if (!opened.ok) throw opened.error;
	return opened.data;
}

describe('PdfDocument.analyzePages', () => {
	test('classifies digital, scanned and unreadable pages', async () => {
		const pdf = await open(
			{ text: 'A digital page with a real text layer.' },
			{},
			{ imageCoverage: 0.95 },
			{ imageCoverage: 0.95, text: 'Invisible OCR layer' },
			{ garbledText: 'Garbled text without a usable unicode map' },
			{ imageCoverage: 0.2, text: 'A page with a small picture.' }
		);
		const result = await pdf.analyzePages();
		await pdf.close();

		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.data.map(page => [page.pageNumber, page.kind, page.reason])).toEqual([
			[1, 'digital', 'text'],
			[2, 'scanned', 'no_text'],
			[3, 'scanned', 'no_text'],
			[4, 'scanned', 'full_page_image'],
			[5, 'scanned', 'unreadable_text'],
			[6, 'digital', 'text'],
		]);
		expect(result.data[3]?.imageCoverage).toBeCloseTo(0.95, 2);
		expect(result.data[4]?.invalidCharRatio).toBe(1);
	});

	test('respects custom thresholds and page selection', async () => {
		const pdf = await open({ text: 'one' }, { imageCoverage: 0.5, text: 'Half covered' });
		const result = await pdf.analyzePages({ imageCoverageThreshold: 0.4, pages: [2] });
		await pdf.close();

		expect(result.ok && result.data.map(page => [page.pageNumber, page.reason])).toEqual([[2, 'full_page_image']]);
	});
});

describe('PdfDocument.eachPage', () => {
	test('exposes the page size and text content', async () => {
		const pdf = await open({ text: 'Hello' });
		const seen: string[] = [];
		await pdf.eachPage(async ({ page, pageNumber, width, height }) => {
			const content = await page.getTextContent();
			seen.push(`${pageNumber} ${width}x${height} ${content.items.map(item => ('str' in item ? item.str : '')).join('')}`);
		});
		await pdf.close();

		expect(seen).toEqual(['1 612x792 Hello']);
	});

	test('visits the selected pages one at a time, awaiting each callback', async () => {
		const pdf = await open({ text: 'one' }, { text: 'two' }, { text: 'three' });
		const order: string[] = [];
		const result = await pdf.eachPage(
			async ({ pageNumber }) => {
				order.push(`start ${pageNumber}`);
				await Bun.sleep(5);
				order.push(`end ${pageNumber}`);
			},
			{ pages: { from: 2, to: 3 } }
		);
		await pdf.close();

		expect(result.ok).toBe(true);
		expect(order).toEqual(['start 2', 'end 2', 'start 3', 'end 3']);
	});

	test('reports the page count', async () => {
		const pdf = await open({ text: 'a' }, { text: 'b' });
		expect(pdf.pageCount).toBe(2);
		await pdf.close();
	});
});

describe('PdfDocument errors', () => {
	test('rejects an invalid source', async () => {
		const result = await PdfDocument.open(new Uint8Array());
		expect(!result.ok && result.error.code).toBe('validation_error');
	});

	test('maps data that is not a PDF to invalid_pdf', async () => {
		const result = await PdfDocument.open(new TextEncoder().encode('definitely not a pdf'));
		expect(!result.ok && result.error.code).toBe('invalid_pdf');
	});

	test('rejects pages that do not exist', async () => {
		const pdf = await open({ text: 'only page' });
		const result = await pdf.eachPage(() => undefined, { pages: [3] });
		await pdf.close();

		expect(!result.ok && result.error.code).toBe('validation_error');
	});

	test('reports a throwing callback as callback_error', async () => {
		const pdf = await open({ text: 'page' });
		const result = await pdf.eachPage(() => {
			throw new Error('boom');
		});
		await pdf.close();

		expect(!result.ok && result.error.code).toBe('callback_error');
		expect(!result.ok && result.error.cause instanceof Error && result.error.cause.message).toBe('boom');
	});

	test('fails with document_closed after close', async () => {
		const pdf = await open({ text: 'page' });
		await pdf.close();
		const result = await pdf.analyzePages();

		expect(!result.ok && result.error.code).toBe('document_closed');
		expect((await pdf.close()).ok).toBe(true);
	});
});
