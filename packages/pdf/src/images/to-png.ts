/**
 * Encodes pdf.js decoded image data as PNG.
 *
 * @module
 */

import { createCanvas } from '@napi-rs/canvas';
import { ImageKind } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { DecodedImage } from '../operators/painted-images';

/** Encodes a decoded image as PNG, or returns `null` for an unsupported pixel format. */
export async function toPng(image: DecodedImage): Promise<Uint8Array | null> {
	const rgba = toRgba(image);
	if (!rgba) return null;

	const canvas = createCanvas(image.width, image.height);
	const context = canvas.getContext('2d');
	const imageData = context.createImageData(image.width, image.height);
	imageData.data.set(rgba);
	context.putImageData(imageData, 0, 0);
	return await canvas.encode('png');
}

/** Expands 1-bit grayscale and 24-bit RGB to 32-bit RGBA. */
function toRgba({ data, height, kind, width }: DecodedImage): Uint8Array | Uint8ClampedArray | null {
	const pixels = width * height;
	if (kind === ImageKind.RGBA_32BPP) return data.byteLength >= pixels * 4 ? data.subarray(0, pixels * 4) : null;

	if (kind === ImageKind.RGB_24BPP) {
		if (data.byteLength < pixels * 3) return null;
		const rgba = new Uint8ClampedArray(pixels * 4);
		for (let pixel = 0; pixel < pixels; pixel++) {
			rgba[pixel * 4] = data[pixel * 3] ?? 0;
			rgba[pixel * 4 + 1] = data[pixel * 3 + 1] ?? 0;
			rgba[pixel * 4 + 2] = data[pixel * 3 + 2] ?? 0;
			rgba[pixel * 4 + 3] = 255;
		}
		return rgba;
	}

	if (kind === ImageKind.GRAYSCALE_1BPP) {
		// Rows are padded to whole bytes; a set bit is white.
		const rowBytes = Math.ceil(width / 8);
		if (data.byteLength < rowBytes * height) return null;
		const rgba = new Uint8ClampedArray(pixels * 4);
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const bit = ((data[y * rowBytes + (x >> 3)] ?? 0) >> (7 - (x & 7))) & 1;
				const offset = (y * width + x) * 4;
				rgba.fill(bit ? 255 : 0, offset, offset + 3);
				rgba[offset + 3] = 255;
			}
		}
		return rgba;
	}

	return null;
}
