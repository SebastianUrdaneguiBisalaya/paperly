/**
 * How a selection reads for the model and for retrieval. Pure, so it is
 * tested without a database.
 *
 * @module
 */

import type { MessageSelection } from '@paperly/database/schema';

/** Characters of the selections added to the retrieval query, so long ones do not drown the question. */
const SELECTION_QUERY_CHARS = 1000;

/** The non-empty lines of a text. */
export function countLines(text: string): number {
	return text.split('\n').filter(line => line.trim() !== '').length;
}

/**
 * A question as the model reads it: the selections first, in order (each
 * quoted text, or what each attached image is, with a figure's description),
 * then the question. Images are numbered in the order they are attached.
 *
 * @param content - The question.
 * @param selections - What the user selected; empty for none.
 */
export function withSelections(content: string, selections: readonly MessageSelection[]): string {
	if (selections.length === 0) return content;
	let image = 0;
	const described = selections.map(selection => {
		if (selection.kind === 'text') return `The user selected this text in "${selection.documentName}", page ${selection.page}:\n"""\n${selection.text}\n"""`;
		image += 1;
		const what = selection.source === 'figure' ? 'a figure' : 'an area';
		const description = selection.description ? `\nThe figure's description: ${selection.description}` : '';
		return `The user selected ${what} of "${selection.documentName}", page ${selection.page}, attached as image ${image}.${description}`;
	});
	return `${described.join('\n\n')}\n\n${content}`;
}

/**
 * The retrieval query of a question: the question, followed by the start of
 * the selected texts (and figures' descriptions) so the sources around them are found.
 */
export function selectionsQuery(content: string, selections: readonly MessageSelection[]): string {
	const extra = selections
		.map(selection => (selection.kind === 'text' ? selection.text : (selection.description ?? '')))
		.filter(text => text !== '')
		.join('\n');
	return extra ? `${content}\n${extra.slice(0, SELECTION_QUERY_CHARS)}` : content;
}
