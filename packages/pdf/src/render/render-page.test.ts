import { describe, expect, test } from 'bun:test';
import { withPages } from '../testing/with-page';
import { renderPage } from './render-page';

describe('renderPage', () => {
	test('renders a page as PNG at the desired width or scale', async () => {
		const [byWidth, byScale] = await withPages([{ text: 'one' }, { text: 'two' }], async page =>
			page.pageNumber === 1 ? await renderPage(page, { desiredWidth: 306, scale: 1 }) : await renderPage(page, { scale: 0.5 })
		);

		expect([byWidth?.width, byWidth?.height]).toEqual([306, 396]);
		expect([byScale?.width, byScale?.height]).toEqual([306, 396]);
		expect([...(byWidth?.png.subarray(0, 4) ?? [])]).toEqual([0x89, 0x50, 0x4e, 0x47]);
	});
});
