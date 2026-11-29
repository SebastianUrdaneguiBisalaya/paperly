'use client';

/**
 * What the user selected in the document viewer to ask the chat about: texts,
 * figures and areas of pages. The viewer adds them; the chat composer reads
 * them and sends them all with the next message.
 *
 * @module
 */

import { create } from 'zustand';
import { type ChatSelection, type SelectionLimit, selectionLimit } from './selection-schema';

const useSelectionStore = create<{ readonly selections: readonly ChatSelection[] }>(() => ({ selections: [] }));

/** The selections waiting to be sent with the next message, in the order they were added. */
export function useChatSelections(): readonly ChatSelection[] {
	return useSelectionStore(state => state.selections);
}

/**
 * Whether one more selection of `kind` can be added, e.g. before uploading
 * an image for it.
 *
 * @returns The limit it would pass, or `null` when it fits.
 */
export function chatSelectionLimit(kind: ChatSelection['kind']): SelectionLimit | null {
	return selectionLimit(useSelectionStore.getState().selections, kind);
}

/** Whether two selections are the same text of a page, or the same uploaded image. */
function isSameSelection(a: ChatSelection, b: ChatSelection): boolean {
	if (a.kind === 'text' && b.kind === 'text') return a.documentId === b.documentId && a.page === b.page && a.text === b.text;
	return a.kind === 'image' && b.kind === 'image' && a.key === b.key;
}

/**
 * Adds a selection to send with the next message, after the pending ones. A
 * selection already pending is not added twice.
 *
 * @returns The limit that kept it out, or `null` when it was added (or already pending).
 */
export function selectForChat(selection: ChatSelection): SelectionLimit | null {
	const { selections } = useSelectionStore.getState();
	if (selections.some(pending => isSameSelection(pending, selection))) return null;
	const limit = selectionLimit(selections, selection.kind);
	if (limit === null) useSelectionStore.setState({ selections: [...selections, selection] });
	return limit;
}

/** Removes one pending selection. */
export function removeChatSelection(selection: ChatSelection): void {
	useSelectionStore.setState(state => ({ selections: state.selections.filter(pending => pending !== selection) }));
}

/** Drops every pending selection, e.g. once they are sent. */
export function clearChatSelections(): void {
	useSelectionStore.setState({ selections: [] });
}

/**
 * The text of a selection with its line count. Lines are counted on the
 * non-empty lines of the text, which the text layer breaks with `\n`.
 *
 * @param raw - The selected text, as the browser reports it.
 * @returns The trimmed text and its lines; `null` when nothing but whitespace was selected.
 */
export function selectedLines(raw: string): { readonly lines: number; readonly text: string } | null {
	const lines = raw
		.split('\n')
		.map(line => line.trim())
		.filter(line => line !== '');
	if (lines.length === 0) return null;
	return { lines: lines.length, text: lines.join('\n') };
}
