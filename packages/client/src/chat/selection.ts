'use client';

/**
 * What the user selected in the document viewer to ask the chat about: text,
 * a figure or an area of a page. The viewer sets it; the chat composer reads
 * it and sends it with the next message.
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

/** A figure or an area of a page, cropped from the rendered page and uploaded as an image. */
export interface ImageSelection {
	/** The figure's block, so the server adds its description; only for figures selected before sending. */
	readonly blockId?: string;
	/** The figure's description, once the server stored the selection; `null` for an area. */
	readonly description: string | null;
	readonly documentId: string;
	readonly documentName: string;
	/** The S3 key of the uploaded image. */
	readonly key: string;
	readonly kind: 'image';
	readonly page: number;
	readonly source: 'figure' | 'area';
}

/** Something selected in the viewer to ask the chat about. */
export type ChatSelection = TextSelection | ImageSelection;

/** A selection as the server stores it with a message, and as messages carry it in their metadata. */
export const chatSelectionSchema = z.discriminatedUnion('kind', [
	z.object({ documentId: z.string(), documentName: z.string(), kind: z.literal('text'), lines: z.number(), page: z.number(), text: z.string() }).readonly(),
	z
		.object({
			blockId: z.string().optional(),
			description: z.string().nullable(),
			documentId: z.string(),
			documentName: z.string(),
			key: z.string(),
			kind: z.literal('image'),
			page: z.number(),
			source: z.enum(['figure', 'area']),
		})
		.readonly(),
]);

/** What the server needs of a selection sent with a message; it reads the document's name (and a figure's description) itself. */
export type SelectionInput =
	| { readonly documentId: string; readonly kind: 'text'; readonly page: number; readonly text: string }
	| { readonly blockId?: string; readonly documentId: string; readonly key: string; readonly kind: 'image'; readonly page: number; readonly source: 'figure' | 'area' };

/** The part of a selection the server needs to resolve it. */
export function selectionInput(selection: ChatSelection): SelectionInput {
	if (selection.kind === 'text') return { documentId: selection.documentId, kind: 'text', page: selection.page, text: selection.text };
	const { blockId, documentId, key, page, source } = selection;
	return blockId ? { blockId, documentId, key, kind: 'image', page, source } : { documentId, key, kind: 'image', page, source };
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
