/**
 * Zod schemas of the message route.
 *
 * @module
 */

import { z } from 'zod';

/** Longest question accepted. */
export const MAX_MESSAGE_CHARS = 4000;

/** Longest selected text accepted with a question. */
export const MAX_SELECTION_CHARS = 8000;

/** Text the user selected in the viewer to ask about. The document's name is read by the server. */
export const selectionInputSchema = z.object({
	documentId: z.uuid(),
	kind: z.literal('text'),
	page: z.int().min(1),
	text: z.string().trim().min(1).max(MAX_SELECTION_CHARS),
});

/** A selection sent with a question. */
export type SelectionInput = z.output<typeof selectionInputSchema>;

/** Body of sending a message: the question, and optionally a selection it is about. The chat model is chosen by the server. */
export const sendMessageBodySchema = z.object({
	content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
	selection: selectionInputSchema.optional(),
});

/** Body of sending a message. */
export type SendMessageBody = z.output<typeof sendMessageBodySchema>;
