/**
 * Zod schemas of the message route.
 *
 * @module
 */

import { z } from 'zod';

/** Longest question accepted. */
export const MAX_MESSAGE_CHARS = 4000;

/** Body of sending a message: the question. The chat model is chosen by the server. */
export const sendMessageBodySchema = z.object({
	content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
});

/** Body of sending a message. */
export type SendMessageBody = z.output<typeof sendMessageBodySchema>;
