/**
 * How a selection reads for the model and for retrieval. Pure, so it is
 * tested without a database.
 *
 * @module
 */

import type { MessageSelection } from '@paperly/database/schema';

/** Characters of the selection added to the retrieval query, so a long one does not drown the question. */
const SELECTION_QUERY_CHARS = 1000;

/** The non-empty lines of a text. */
export function countLines(text: string): number {
	return text.split('\n').filter(line => line.trim() !== '').length;
}

/**
 * A question as the model reads it: the selected text first, quoted with its
 * document and page, then the question.
 *
 * @param content - The question.
 * @param selection - What the user selected, if anything.
 */
export function withSelection(content: string, selection: MessageSelection | null): string {
	if (!selection) return content;
	return `The user selected this text in "${selection.documentName}", page ${selection.page}:\n"""\n${selection.text}\n"""\n\n${content}`;
}

/**
 * The retrieval query of a question: the question, followed by the start of
 * the selection so the sources around it are found.
 */
export function selectionQuery(content: string, selection: MessageSelection | null): string {
	return selection ? `${content}\n${selection.text.slice(0, SELECTION_QUERY_CHARS)}` : content;
}
