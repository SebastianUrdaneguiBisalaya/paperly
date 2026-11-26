/**
 * Zod schemas of the conversation routes.
 *
 * @module
 */

import { pageQuerySchema } from '@paperly/database/pagination';
import { z } from 'zod';

/** `[workspaceId]/conversations/[conversationId]` route segments. Malformed ids are answered with 404. */
export const conversationParamsSchema = z.object({ conversationId: z.string(), workspaceId: z.string() });

/** The longest conversation title. */
export const MAX_CONVERSATION_TITLE_LENGTH = 200;

/** A conversation title: trimmed, not empty. */
const titleSchema = z.string().trim().min(1).max(MAX_CONVERSATION_TITLE_LENGTH);

/** Body of creating a conversation; the title is optional. */
export const createConversationBodySchema = z.object({ title: titleSchema.optional() });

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
