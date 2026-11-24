/**
 * Builds small PDFs in memory for local tests, so no binary fixtures or
 * network access are needed.
 *
 * @module
 */

/** One page of a generated PDF. Pages are 612 × 792 points (US Letter). */
export interface FixturePage {
	/** Text inside a single framed box (not a table). */
	readonly box?: string;
	/** A 100 × 100 px image drawn in this rectangle (points). */
	readonly figure?: { readonly height: number; readonly width: number; readonly x: number; readonly y: number };
	/** Text drawn with a font whose `ToUnicode` map points to private-use characters (unreadable). */
	readonly garbledText?: string;
	/** A 2 × 2 RGB image covering this fraction of the page area, from the bottom-left corner. */
	readonly imageCoverage?: number;
	/** Styled lines of text placed at exact positions. */
	readonly lines?: readonly FixtureLine[];
	/** A table with ruling lines: 120 × 24 pt cells, top-left corner at (72, 600). */
	readonly table?: readonly (readonly string[])[];
	/** Text drawn with Helvetica. */
	readonly text?: string;
	/** Helvetica text at (72, 500) with a line drawn under it. */
	readonly underlined?: string;
}

/** A line of styled runs starting at (`x`, `y`), the baseline. */
export interface FixtureLine {
	readonly runs: readonly FixtureRun[];
	/** Font size in points. Default `12`. */
	readonly size?: number;
	readonly x: number;
	readonly y: number;
}

/** A run of text. A `link` adds a `Link` annotation covering the run. */
export interface FixtureRun {
	readonly bold?: boolean;
	readonly italic?: boolean;
	readonly link?: string;
	readonly text: string;
}

/** Helvetica advance widths (1/1000 em) for ASCII 32–126, from its AFM metrics. */
const HELVETICA_WIDTHS = [
	278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611,
	778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833,
	556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

/** Width of `text` in points when drawn with Helvetica at `size`. */
function textWidth(text: string, size: number): number {
	let width = 0;
	for (const char of text) width += HELVETICA_WIDTHS[(char.codePointAt(0) ?? 0) - 32] ?? 556;
	return (width * size) / 1000;
}

/**
 * Draws a line in one text object, so pdf.js advances between runs with real
 * font metrics. Link rectangles use regular Helvetica widths: put links before
 * any bold run of the same line.
 */
function lineOperations(line: FixtureLine): { readonly annotations: string[]; readonly operations: string[] } {
	const size = line.size ?? 12;
	const annotations: string[] = [];
	const shows: string[] = [];
	let x = line.x;
	for (const run of line.runs) {
		const font = run.bold && run.italic ? '/F6' : run.bold ? '/F4' : run.italic ? '/F5' : '/F1';
		const width = textWidth(run.text, size);
		shows.push(`${font} ${size} Tf ${literal(run.text)} Tj`);
		if (run.link) annotations.push(`<< /Type /Annot /Subtype /Link /Rect [${x} ${line.y - 3} ${x + width} ${line.y + size}] /Border [0 0 0] /A << /S /URI /URI ${literal(run.link)} >> >>`);
		x += width;
	}
	return { annotations, operations: [`BT ${line.x} ${line.y} Td ${shows.join(' ')} ET`] };
}

const CELL_WIDTH = 120;
const CELL_HEIGHT = 24;
const TABLE_LEFT = 72;
const TABLE_TOP = 600;

/** Draws the grid lines and the cell texts of a table. */
function tableOperations(rows: readonly (readonly string[])[]): string[] {
	const columns = Math.max(0, ...rows.map(row => row.length));
	const right = TABLE_LEFT + columns * CELL_WIDTH;
	const bottom = TABLE_TOP - rows.length * CELL_HEIGHT;
	const operations = ['0.5 w'];
	for (let row = 0; row <= rows.length; row++) operations.push(`${TABLE_LEFT} ${TABLE_TOP - row * CELL_HEIGHT} m ${right} ${TABLE_TOP - row * CELL_HEIGHT} l S`);
	for (let column = 0; column <= columns; column++) operations.push(`${TABLE_LEFT + column * CELL_WIDTH} ${TABLE_TOP} m ${TABLE_LEFT + column * CELL_WIDTH} ${bottom} l S`);
	rows.forEach((row, rowIndex) => {
		row.forEach((cell, column) => {
			const x = TABLE_LEFT + column * CELL_WIDTH + 4;
			const y = TABLE_TOP - (rowIndex + 1) * CELL_HEIGHT + 8;
			operations.push(`BT /F1 10 Tf ${x} ${y} Td ${literal(cell)} Tj ET`);
		});
	});
	return operations;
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
	// 1 catalog, 2 page tree, 3 Helvetica, 4 garbled font, 5 its ToUnicode map, 6 small image,
	// 7-9 Helvetica bold / oblique / bold-oblique, 10 large image; pages from 11.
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
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>',
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-BoldOblique /Encoding /WinAnsiEncoding >>',
		stream('/Type /XObject /Subtype /Image /Width 100 /Height 100 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /ASCIIHexDecode', `${'3366CC'.repeat(100 * 100)}>`),
	];
	const pageIds: number[] = [];

	for (const page of pages) {
		const operations: string[] = [];
		const annotations: string[] = [];
		if (page.imageCoverage !== undefined) {
			const side = Math.sqrt(page.imageCoverage);
			operations.push(`q ${PAGE_WIDTH * side} 0 0 ${PAGE_HEIGHT * side} 0 0 cm /Im1 Do Q`);
		}
		if (page.text !== undefined) operations.push(`BT /F1 12 Tf 72 720 Td ${literal(page.text)} Tj ET`);
		if (page.table !== undefined) operations.push(...tableOperations(page.table));
		if (page.box !== undefined) operations.push(`72 300 200 40 re S BT /F1 10 Tf 80 315 Td ${literal(page.box)} Tj ET`);
		if (page.garbledText !== undefined) operations.push(`BT /F2 12 Tf 72 700 Td ${literal(page.garbledText)} Tj ET`);
		if (page.underlined !== undefined) operations.push(`BT /F1 12 Tf 72 500 Td ${literal(page.underlined)} Tj ET`, `0.8 w 72 497 m ${72 + textWidth(page.underlined, 12)} 497 l S`);
		if (page.figure !== undefined) operations.push(`q ${page.figure.width} 0 0 ${page.figure.height} ${page.figure.x} ${page.figure.y} cm /Im2 Do Q`);
		for (const line of page.lines ?? []) {
			const drawn = lineOperations(line);
			operations.push(...drawn.operations);
			annotations.push(...drawn.annotations);
		}

		const contentId = objects.length + 1;
		objects.push(stream('', operations.join('\n')));
		const pageId = objects.length + 1;
		objects.push(
			`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Contents ${contentId} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R /F4 7 0 R /F5 8 0 R /F6 9 0 R >> /XObject << /Im1 6 0 R /Im2 10 0 R >> >> /Annots [${annotations.join(' ')}] >>`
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
