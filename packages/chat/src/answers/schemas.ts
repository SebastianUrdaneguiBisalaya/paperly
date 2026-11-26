/**
 * Zod schemas of the message route.
 *
 * @module
 */

import { z } from 'zod';

/** Longest question accepted. */
export const MAX_MESSAGE_CHARS = 4000;

/** Body of sending a message: the question and, optionally, a chat model of the catalog. */
export const sendMessageBodySchema = z.object({
	content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
	/** A chat model id of the `@paperly/ai` catalog; the default chat model when omitted. */
	model: z.string().trim().min(1).optional(),
});

/** Body of sending a message. */
export type SendMessageBody = z.output<typeof sendMessageBodySchema>;
