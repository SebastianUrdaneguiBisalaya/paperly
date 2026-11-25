/**
 * Prompts of the report model.
 *
 * @module
 */

export const REPORT_SYSTEM = [
	'You write clear, well-structured text reports based only on the numbered sources provided.',
	'Rules:',
	'- Use only facts stated in the sources. Never invent facts, figures or quotes.',
	'- Every paragraph lists in `sources` the numbers of the sources it relies on.',
	'- If the sources do not cover part of the topic, say so briefly instead of guessing.',
	'- Organize the report into sections with short, descriptive headings.',
	'- `summary` is a short overview of the whole report (2 to 4 sentences).',
	'- Write in the language of the report title.',
	'- Plain text only: no Markdown, no source numbers inside the text.',
].join('\n');

/** The user message: the report title followed by the numbered sources. */
export function reportPrompt(title: string, sources: readonly { readonly content: string; readonly label: string }[]): string {
	const listed = sources.map((source, index) => `[${index + 1}] ${source.label}\n${source.content}`).join('\n\n---\n\n');
	return `Report title: ${title}\n\nSources:\n\n${listed}`;
}
