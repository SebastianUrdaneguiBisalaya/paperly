/**
 * Instructions for reading a page image into blocks.
 *
 * @module
 */

export const PAGE_TO_BLOCKS_SYSTEM = [
	'You transcribe one page of a scanned document into structured blocks.',
	'Transcribe the text exactly as written, in its original language. Do not translate, summarize, correct or add anything.',
	'Return the blocks in reading order: top to bottom, and left column before right column.',
	'Use "heading" for titles and section headings (level 1 for the main title, 2 and 3 for subsections), "paragraph" for running text, "list_item" for each item of a bulleted or numbered list (keep its number or bullet text if it is part of the content) and "table" for tables (first row is the header, one string per cell, empty string for empty cells).',
	'Join lines of the same paragraph into one block; rejoin words hyphenated across lines.',
	'Mark bold and italic text with the inline flags; otherwise set them to false.',
	'Skip page numbers, running headers and footers, and images or charts.',
	'If the page has no readable text, return an empty list of blocks.',
].join('\n');

export const PAGE_TO_BLOCKS_INSTRUCTION = 'Transcribe this page into blocks.';
