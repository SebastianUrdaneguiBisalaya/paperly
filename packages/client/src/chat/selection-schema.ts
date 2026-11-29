/**
 * The shape of a chat selection: its types, the schema the server data is
 * parsed with, and what the server needs of it. Kept apart from the
 * `'use client'` store in `selection.ts` so server code reached through the
 * package index gets the real schema, not a client reference.
 *
 * @module
 */

import { z } from 'zod';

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

/** Most selections sent with one question; matches `MAX_SELECTIONS` of `@paperly/chat`, which is not client-safe. */
export const MAX_SELECTIONS = 5;

/** Most images (figures or areas) among them; matches `MAX_IMAGE_SELECTIONS` of `@paperly/chat`. */
export const MAX_IMAGE_SELECTIONS = 3;

/** Why a selection cannot be added: the question has {@link MAX_SELECTIONS}, or {@link MAX_IMAGE_SELECTIONS} images. */
export type SelectionLimit = 'selections' | 'images';

/**
 * Whether one more selection of `kind` fits with the pending ones.
 *
 * @returns The limit it would pass, or `null` when it fits.
 */
export function selectionLimit(selections: readonly ChatSelection[], kind: ChatSelection['kind']): SelectionLimit | null {
	if (selections.length >= MAX_SELECTIONS) return 'selections';
	if (kind === 'image' && selections.filter(selection => selection.kind === 'image').length >= MAX_IMAGE_SELECTIONS) return 'images';
	return null;
}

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
