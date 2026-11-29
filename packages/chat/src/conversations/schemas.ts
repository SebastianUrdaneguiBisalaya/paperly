/**
 * Zod schemas of the conversation routes.
 *
 * @module
 */

import { pageQuerySchema } from '@paperly/database/pagination';
import { z } from 'zod';
import { sendMessageBodySchema } from '../answers/schemas';

/** `[workspaceId]/conversations/[conversationId]` route segments. Malformed ids are answered with 404. */
export const conversationParamsSchema = z.object({ conversationId: z.string(), workspaceId: z.string() });

/** The longest conversation title. */
export const MAX_CONVERSATION_TITLE_LENGTH = 200;

/** A conversation title: trimmed, not empty. */
const titleSchema = z.string().trim().min(1).max(MAX_CONVERSATION_TITLE_LENGTH);

/** Characters of the first message kept as the title of a new conversation. */
export const FIRST_MESSAGE_TITLE_LENGTH = 80;

/** Body of creating a conversation: its first message (with what it is about, if anything), which also titles it. */
export const createConversationBodySchema = sendMessageBodySchema;

/**
 * The title of a conversation started with a message: its first
 * {@link FIRST_MESSAGE_TITLE_LENGTH} characters, on one line.
 *
 * @param content - The first message, already trimmed.
 */
export function titleFromMessage(content: string): string {
	return content.replace(/\s+/g, ' ').slice(0, FIRST_MESSAGE_TITLE_LENGTH).trim();
}

/** Body of creating a conversation. */
export type CreateConversationBody = z.output<typeof createConversationBodySchema>;

/** Body of renaming a conversation. */
export const renameConversationBodySchema = z.object({ title: titleSchema });

/** Body of renaming a conversation. */
export type RenameConversationBody = z.output<typeof renameConversationBodySchema>;

/** The longest title filter accepted. */
export const MAX_CONVERSATION_QUERY_LENGTH = 200;

/** `GET [workspaceId]/conversations` search params: the page and an optional case-insensitive title filter `q`. */
export const listConversationsQuerySchema = pageQuerySchema.extend({
	q: z
		.string()
		.trim()
		.max(MAX_CONVERSATION_QUERY_LENGTH)
		.transform(value => value || undefined)
		.optional(),
});

/** The parsed search params of the conversations list. */
export type ListConversationsQuery = z.output<typeof listConversationsQuerySchema>;

/** `GET [workspaceId]/conversations/[conversationId]` search params: the page of messages (`cursor` loads older ones). */
export const conversationMessagesQuerySchema = pageQuerySchema;

/** The parsed search params of a conversation's messages. */
export type ConversationMessagesQuery = z.output<typeof conversationMessagesQuerySchema>;
