/**
 * Renders a page to PNG.
 *
 * @module
 */

import { createCanvas } from '@napi-rs/canvas';
import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

/** The rendered page. */
export interface RenderedPage {
	readonly height: number;
	readonly png: Uint8Array;
	readonly width: number;
}

/**
 * Renders a page as PNG at `scale`, or at `desiredWidth` pixels wide when set.
 * The canvas is released as soon as the PNG is encoded.
 */
export async function renderPage(page: PDFPageProxy, { desiredWidth, scale }: { readonly desiredWidth?: number; readonly scale: number }): Promise<RenderedPage> {
	const base = page.getViewport({ scale: 1 });
	const viewport = page.getViewport({ scale: desiredWidth ? desiredWidth / base.width : scale });
	const width = Math.max(1, Math.round(viewport.width));
	const height = Math.max(1, Math.round(viewport.height));

	const canvas = createCanvas(width, height);
	await page.render({ canvas, viewport }).promise;
	return { height, png: await canvas.encode('png'), width };
}
