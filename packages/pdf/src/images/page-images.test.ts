import { describe, expect, test } from 'bun:test';
import { withPages } from '../testing/with-page';
import { pageImages } from './page-images';
import { toPng } from './to-png';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47];

describe('pageImages', () => {
	test('yields the embedded images of each page with their transform', async () => {
		const perPage = await withPages([{ imageCoverage: 1 }, { text: 'no image' }, { figure: { height: 50, width: 80, x: 10, y: 20 } }], async page => {
			const images = [];
			for await (const { image, transform } of pageImages(page)) images.push([image.width, image.height, transform[0], transform[3], transform[4], transform[5]]);
			return images;
		});

		expect(perPage).toEqual([[[2, 2, 612, 792, 0, 0]], [], [[100, 100, 80, 50, 10, 20]]]);
	});
});

describe('toPng', () => {
	test('encodes decoded image data as PNG', async () => {
		const [png] = await withPages([{ figure: { height: 100, width: 100, x: 0, y: 0 } }], async page => {
			for await (const { image } of pageImages(page)) return await toPng(image);
			return null;
		});

		expect([...(png?.subarray(0, 4) ?? [])]).toEqual(PNG_SIGNATURE);
	});
});
