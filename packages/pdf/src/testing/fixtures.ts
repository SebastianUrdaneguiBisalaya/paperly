/**
 * Builds small PDFs in memory for local tests, so no binary fixtures or
 * network access are needed.
 *
 * @module
 */

/** One page of a generated PDF. Pages are 612 × 792 points (US Letter). */
export interface FixturePage {
	/** Text drawn with a font whose `ToUnicode` map points to private-use characters (unreadable). */
	readonly garbledText?: string;
	/** A 2 × 2 RGB image covering this fraction of the page area, from the bottom-left corner. */
	readonly imageCoverage?: number;
	/** Text drawn with Helvetica. */
	readonly text?: string;
}

export const PAGE_WIDTH = 612;
export const PAGE_HEIGHT = 792;

const encoder = new TextEncoder();

/** Escapes a string for a PDF literal string `( … )`. */
function literal(text: string): string {
	return `(${text.replace(/[\\()]/g, '\\$&')})`;
}

function stream(dictionary: string, content: string): string {
	return `<< ${dictionary} /Length ${encoder.encode(content).byteLength} >>\nstream\n${content}\nendstream`;
}

/**
 * Generates a valid PDF with the given pages.
 *
 * @example
 * ```ts
 * const bytes = buildPdf([{ text: 'Hello' }, { imageCoverage: 1 }]);
 * ```
 */
export function buildPdf(pages: readonly FixturePage[]): Uint8Array {
	// 1 catalog, 2 page tree, 3 Helvetica, 4 garbled font, 5 its ToUnicode map, 6 image; pages from 7.
	const objects: string[] = [
		'',
		'',
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /ToUnicode 5 0 R >>',
		stream(
			'',
			[
				'/CIDInit /ProcSet findresource begin 12 dict begin begincmap',
				'/CMapName /Garbled def /CMapType 2 def',
				'1 begincodespacerange <00> <FF> endcodespacerange',
				'1 beginbfrange <20> <7E> <E000> endbfrange',
				'endcmap CMapName currentdict /CMap defineresource pop end end',
			].join('\n')
		),
		stream('/Type /XObject /Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode', 'FF0000 00FF00 0000FF FFFFFF>'),
	];
	const pageIds: number[] = [];

	for (const page of pages) {
		const operations: string[] = [];
		if (page.imageCoverage !== undefined) {
			const side = Math.sqrt(page.imageCoverage);
			operations.push(`q ${PAGE_WIDTH * side} 0 0 ${PAGE_HEIGHT * side} 0 0 cm /Im1 Do Q`);
		}
		if (page.text !== undefined) operations.push(`BT /F1 12 Tf 72 720 Td ${literal(page.text)} Tj ET`);
		if (page.garbledText !== undefined) operations.push(`BT /F2 12 Tf 72 700 Td ${literal(page.garbledText)} Tj ET`);

		const contentId = objects.length + 1;
		objects.push(stream('', operations.join('\n')));
		const pageId = objects.length + 1;
		objects.push(
			`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 6 0 R >> >> >>`
		);
		pageIds.push(pageId);
	}

	objects[0] = '<< /Type /Catalog /Pages 2 0 R >>';
	objects[1] = `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

	let body = '%PDF-1.7\n';
	const offsets: number[] = [];
	objects.forEach((object, index) => {
		offsets.push(encoder.encode(body).byteLength);
		body += `${index + 1} 0 obj\n${object}\nendobj\n`;
	});
	const xref = encoder.encode(body).byteLength;
	body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
	for (const offset of offsets) body += `${String(offset).padStart(10, '0')} 00000 n \n`;
	body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
	return encoder.encode(body);
}
