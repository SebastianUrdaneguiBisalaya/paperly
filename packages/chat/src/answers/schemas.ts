/**
 * Zod schemas of the message route.
 *
 * @module
 */

import { documentScopeSchema } from '@paperly/documents/scope';
import { z } from 'zod';

/** Longest question accepted. */
export const MAX_MESSAGE_CHARS = 4000;

/** Longest selected text accepted with a question. */
export const MAX_SELECTION_CHARS = 8000;

/** Most selections sent with one question. */
export const MAX_SELECTIONS = 5;

/** Most images (figures or areas) among the selections of one question; each one is read by the model. */
export const MAX_IMAGE_SELECTIONS = 3;

/** Largest image (a figure or an area of a page) accepted as a selection, in bytes. */
export const MAX_SELECTION_IMAGE_BYTES = 8 * 1024 * 1024;

/** The only type of a selected image: the viewer crops it from the page as PNG. */
export const SELECTION_IMAGE_CONTENT_TYPE = 'image/png';

/** Text the user selected in the viewer. The document's name is read by the server. */
const textSelectionInputSchema = z.object({
	documentId: z.uuid(),
	kind: z.literal('text'),
	page: z.int().min(1),
	text: z.string().trim().min(1).max(MAX_SELECTION_CHARS),
});

/** A figure or an area of a page, uploaded as an image with a signed upload. */
const imageSelectionInputSchema = z.object({
	/** The figure's block, to add its description; only for figures. */
	blockId: z.string().min(1).max(200).optional(),
	documentId: z.uuid(),
	/** The key of the signed upload. */
	key: z.string().min(1).max(500),
	kind: z.literal('image'),
	page: z.int().min(1),
	source: z.enum(['figure', 'area']),
});

/** What the user selected in the viewer to ask about. */
export const selectionInputSchema = z.discriminatedUnion('kind', [textSelectionInputSchema, imageSelectionInputSchema]);

/** A selection sent with a question. */
export type SelectionInput = z.output<typeof selectionInputSchema>;

/** The selections of a question, in the order they were added: at most {@link MAX_SELECTIONS}, of which {@link MAX_IMAGE_SELECTIONS} images. */
export const selectionsInputSchema = z
	.array(selectionInputSchema)
	.max(MAX_SELECTIONS)
	.refine(selections => selections.filter(selection => selection.kind === 'image').length <= MAX_IMAGE_SELECTIONS, { message: `At most ${MAX_IMAGE_SELECTIONS} images.` });

/**
 * Body of sending a message: the question, the documents it is about (the
 * open tabs) and what the user selected in the viewer, if anything. The chat
 * model is chosen by the server.
 */
export const sendMessageBodySchema = z.object({
	content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
	documentIds: documentScopeSchema,
	selections: selectionsInputSchema.default([]),
});

/** Body of sending a message. */
export type SendMessageBody = z.output<typeof sendMessageBodySchema>;

/** Body of signing the upload of a selected image: its document and exact size. */
export const signSelectionImageBodySchema = z.object({
	documentId: z.uuid(),
	sizeBytes: z.int().min(1).max(MAX_SELECTION_IMAGE_BYTES),
});

/** Body of signing the upload of a selected image. */
export type SignSelectionImageBody = z.output<typeof signSelectionImageBodySchema>;
