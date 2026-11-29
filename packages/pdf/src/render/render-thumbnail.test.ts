import { describe, expect, test } from 'bun:test';
import { buildPdf } from '../testing/fixtures';
import { renderThumbnail, THUMBNAIL_WIDTH } from './render-thumbnail';

/** `RIFF....WEBP`: the WebP file signature. */
function isWebp(bytes: Uint8Array): boolean {
	const text = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
	return text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP';
}

describe('renderThumbnail', () => {
	test('renders the first page as a WebP of the thumbnail width, keeping its proportions', async () => {
		const rendered = await renderThumbnail(buildPdf([{ text: 'First page.' }, { text: 'Second page.' }]));
		expect(rendered.ok).toBe(true);
		if (!rendered.ok) return;
		expect(rendered.data.width).toBe(THUMBNAIL_WIDTH);
		expect(rendered.data.height).toBeGreaterThan(rendered.data.width);
		expect(isWebp(rendered.data.webp)).toBe(true);
	});

	test('fails on bytes that are not a PDF', async () => {
		const rendered = await renderThumbnail(new TextEncoder().encode('not a pdf'));
		expect(rendered.ok).toBe(false);
	});
});
