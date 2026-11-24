/**
 * Serializes blocks to Markdown for embeddings, LLM context and reports.
 * The output is derived on demand and never persisted.
 *
 * @module
 */

import type { Block, Inline, TableBlock } from '../model/types';

/**
 * Converts blocks to Markdown. Consecutive list items form one list; every
 * other block is separated by a blank line.
 *
 * @param blocks - The blocks in reading order.
 * @returns The Markdown document, without a trailing newline.
 *
 * @example
 * ```ts
 * toMarkdown([
 * 	{ id: 'b1', page: 1, type: 'heading', level: 1, content: [{ text: 'Report' }] },
 * 	{ id: 'b2', page: 1, type: 'paragraph', content: [{ text: 'See ' }, { text: 'docs', href: 'https://example.com' }] },
 * ]);
 * // '# Report\n\nSee [docs](https://example.com)'
 * ```
 */
export function toMarkdown(blocks: readonly Block[]): string {
	let markdown = '';
	let previous: Block['type'] | null = null;
	for (const block of blocks) {
		const rendered = renderBlock(block);
		if (rendered === '') continue;
		if (previous !== null) markdown += previous === 'list_item' && block.type === 'list_item' ? '\n' : '\n\n';
		markdown += rendered;
		previous = block.type;
	}
	return markdown;
}

function renderBlock(block: Block): string {
	switch (block.type) {
		case 'heading': {
			const text = renderInlines(block.content);
			return text === '' ? '' : `${'#'.repeat(block.level)} ${text}`;
		}
		case 'paragraph':
			return escapeLineStart(renderInlines(block.content));
		case 'list_item':
			return `- ${renderInlines(block.content)}`;
		case 'table':
			return renderTable(block);
		case 'figure':
			return `![${escapeText(singleLine(block.description))}](${escapeHref(block.assetKey)})`;
	}
}

/** Renders a GitHub-flavored Markdown table; the first row is the header. */
function renderTable(block: TableBlock): string {
	const width = Math.max(0, ...block.rows.map(row => row.length));
	if (width === 0) return '';
	const lines = block.rows.map(row => {
		const cells = Array.from({ length: width }, (_, index) => renderInlines(row[index] ?? []).replaceAll('|', '\\|'));
		return `| ${cells.join(' | ')} |`;
	});
	lines.splice(1, 0, `|${' --- |'.repeat(width)}`);
	return lines.join('\n');
}

/** Renders inline content on a single line, merging adjacent runs with the same formatting. */
function renderInlines(content: readonly Inline[]): string {
	return mergeRuns(content).map(renderInline).join('').replace(/ {2,}/g, ' ').trim();
}

function renderInline(inline: Inline): string {
	const text = singleLine(inline.text);
	const core = text.trim();
	if (core === '') return text;
	const marker = inline.bold && inline.italic ? '***' : inline.bold ? '**' : inline.italic ? '*' : '';
	let rendered = `${marker}${escapeText(core)}${marker}`;
	if (inline.href) rendered = `[${rendered}](${escapeHref(inline.href)})`;
	const leading = text.startsWith(core) ? '' : ' ';
	const trailing = text.endsWith(core) ? '' : ' ';
	return `${leading}${rendered}${trailing}`;
}

/** Joins adjacent runs with identical formatting, so markers like `**a****b**` never appear. */
function mergeRuns(content: readonly Inline[]): Inline[] {
	const merged: Inline[] = [];
	for (const inline of content) {
		const last = merged.at(-1);
		if (last && sameFormat(last, inline)) merged[merged.length - 1] = { ...last, text: last.text + inline.text };
		else merged.push(inline);
	}
	return merged;
}

function sameFormat(a: Inline, b: Inline): boolean {
	return Boolean(a.bold) === Boolean(b.bold) && Boolean(a.italic) === Boolean(b.italic) && a.href === b.href;
}

/** Collapses line breaks so a run never splits its block. */
function singleLine(text: string): string {
	return text.replace(/\s*[\r\n]+\s*/g, ' ');
}

/** Escapes characters that Markdown would read as inline syntax. */
function escapeText(text: string): string {
	return text.replace(/[\\`*_[\]<>]/g, '\\$&');
}

/** Escapes a paragraph start that Markdown would read as a heading, quote, list or rule. */
function escapeLineStart(text: string): string {
	return text.replace(/^[#>+\-=]/, '\\$&').replace(/^(\d+)([.)])/, '$1\\$2');
}

/** Percent-encodes characters that would end or break a link destination. */
function escapeHref(href: string): string {
	return href.replace(/[\s()<>]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`);
}
