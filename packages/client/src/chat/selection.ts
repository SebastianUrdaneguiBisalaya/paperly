'use client';

/**
 * What the user selected in the document viewer to ask the chat about. The
 * viewer sets it with "Ask AI"; the chat composer reads it and sends it with
 * the next message.
 *
 * @module
 */

import { z } from 'zod';
import { create } from 'zustand';

/** Text selected on a page of a document. */
export interface TextSelection {
	readonly documentId: string;
	readonly documentName: string;
	readonly kind: 'text';
	/** How many lines the selection spans. */
	readonly lines: number;
	/** The page, from 1. */
	readonly page: number;
	readonly text: string;
}

/** Something selected in the viewer to ask the chat about. */
export type ChatSelection = TextSelection;

/** A selection as the server stores it with a message, and as messages carry it in their metadata. */
export const chatSelectionSchema = z.object({ documentId: z.string(), documentName: z.string(), kind: z.literal('text'), lines: z.number(), page: z.number(), text: z.string() }).readonly();

/** What the server needs of a selection sent with a message; it reads the document's name itself. */
export function selectionInput(selection: ChatSelection): { readonly documentId: string; readonly kind: 'text'; readonly page: number; readonly text: string } {
	return { documentId: selection.documentId, kind: selection.kind, page: selection.page, text: selection.text };
}

const useSelectionStore = create<{ readonly selection: ChatSelection | null }>(() => ({ selection: null }));

/** The selection waiting to be sent with the next message; `null` when there is none. */
export function useChatSelection(): ChatSelection | null {
	return useSelectionStore(state => state.selection);
}

/** Sets the selection to send with the next message, replacing any previous one. */
export function selectForChat(selection: ChatSelection): void {
	useSelectionStore.setState({ selection });
}

/** Drops the selection, e.g. once it is sent or removed. */
export function clearChatSelection(): void {
	useSelectionStore.setState({ selection: null });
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
