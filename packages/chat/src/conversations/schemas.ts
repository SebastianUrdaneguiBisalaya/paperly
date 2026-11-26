/**
 * Zod schemas of the conversation routes.
 *
 * @module
 */

import { z } from 'zod';

/** `[workspaceId]/conversations/[conversationId]` route segments. Malformed ids are answered with 404. */
export const conversationParamsSchema = z.object({ conversationId: z.string(), workspaceId: z.string() });

/** Body of creating a conversation; the title is optional. */
export const createConversationBodySchema = z.object({ title: z.string().trim().min(1).max(200).optional() });

/** Body of creating a conversation. */
export type CreateConversationBody = z.output<typeof createConversationBodySchema>;
