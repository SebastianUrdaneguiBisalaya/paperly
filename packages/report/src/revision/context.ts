/**
 * The revision prompt, sized to the instruction instead of the whole report:
 * the outline, the targeted blocks in full, the recent version log and the
 * sources.
 *
 * @module
 */

import { type Operation, pickReportBlocks, type ReportDocument, reportMarkdown, reportOutline } from '@paperly/report-blocks';
import type { ReportSource } from '../generation/generate-report';

/** Blocks around each selected block that are sent in full. */
export const SELECTION_NEIGHBORS = 1;

/** A past version, as the version log shows it. */
export interface VersionLogEntry {
	/** The instruction of an AI change; `null` otherwise. */
	readonly message: string | null;
	readonly operations: readonly Operation[];
	readonly origin: string;
	readonly version: number;
}

/** What the revision prompt is built from. */
export interface RevisionContext {
	/** The version the instruction applies to. */
	readonly document: ReportDocument;
	readonly instruction: string;
	/** The ids of the blocks selected in the editor; empty for none. */
	readonly selection: readonly string[];
	/** Numbered sources the model may cite; source `n` is `sources[n - 1]`. */
	readonly sources: readonly ReportSource[];
	/** The most recent versions, newest first. */
	readonly versionLog: readonly VersionLogEntry[];
}

export const REVISION_SYSTEM = [
	'You edit an existing report by returning block operations. Never rewrite the whole report.',
	'Rules:',
	'- Change only what the instruction asks; leave every other block as it is.',
	'- Refer to blocks by the ids shown in brackets in the outline, e.g. `p3`.',
	'- `insert` adds a block after `afterId` ("" for the start); `update` replaces a block; `delete` removes it; `move` places it after `afterId`.',
	'- Headings use `level` 1 to 3. Paragraphs list in `sources` the numbers of the sources they rely on.',
	'- Use only facts stated in the report or in the numbered sources. Never invent facts, figures or quotes.',
	'- Tables and charts put their props as JSON in `data`: a table is {"columns": [...], "rows": [[...]]}; a chart is {"kind": "bar"|"line"|"area"|"pie", "title": string|null, "categories": [...], "series": [{"name": string, "values": [...]}]}.',
	'- Plain text only in `text`: no Markdown, no source numbers.',
	'- Write in the language of the report.',
	'- Return no operations when the instruction needs no change.',
].join('\n');

/**
 * One line per version: what produced it and which blocks it touched.
 *
 * @param entries - The versions, newest first.
 *
 * @example
 * ```ts
 * formatVersionLog([{ message: 'Add a conclusion', operations, origin: 'ai_revise', version: 3 }]);
 * // v3 ai_revise "Add a conclusion": insert 1, update p2
 * ```
 */
export function formatVersionLog(entries: readonly VersionLogEntry[]): string {
	return entries
		.map(entry => {
			const header = `v${entry.version} ${entry.origin}${entry.message ? ` "${entry.message}"` : ''}`;
			return `${header}: ${summarizeOperations(entry.operations) || 'no changes'}`;
		})
		.join('\n');
}

/**
 * The user message of the revision model.
 *
 * @param context - The report, instruction, selection, version log and sources.
 */
export function revisionPrompt(context: RevisionContext): string {
	const selected = context.selection.length > 0 ? reportMarkdown(pickReportBlocks(context.document, context.selection, { neighbors: SELECTION_NEIGHBORS })) : '';
	const sources = context.sources.map((source, index) => `[${index + 1}] ${source.citation.documentName}, page ${source.citation.page}\n${source.content}`).join('\n\n---\n\n');
	return [
		`Instruction: ${context.instruction}`,
		`Report outline (one line per block, with its id):\n${reportOutline(context.document)}`,
		`Selected blocks, with their neighbors, in full:\n${selected || 'None: the instruction applies to the report as a whole.'}`,
		`Recent changes, newest first:\n${formatVersionLog(context.versionLog) || 'None.'}`,
		`Sources:\n${sources || 'None.'}`,
	].join('\n\n');
}

function summarizeOperations(operations: readonly Operation[]): string {
	const inserts = operations.filter(operation => operation.op === 'insert').length;
	const parts = operations.flatMap(operation => {
		switch (operation.op) {
			case 'insert':
				return [];
			case 'set_title':
				return ['rename'];
			default:
				return [`${operation.op} ${operation.id}`];
		}
	});
	return [...(inserts > 0 ? [`insert ${inserts}`] : []), ...parts].join(', ');
}
