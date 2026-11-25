/**
 * Chat history: conversations, their messages and the chunks each answer cites.
 *
 * @module
 */

import { index, integer, pgEnum, pgTable, primaryKey, text, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { createdAt, id, updatedAt } from './columns';
import { chunks } from './rag';
import { workspaces } from './workspaces';

export const messageRole = pgEnum('message_role', ['user', 'assistant']);

export const conversations = pgTable(
	'conversations',
	{
		id: id(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		createdBy: text('created_by')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		/** `null` until one is generated or set. */
		title: text('title'),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	table => [index('conversations_workspace_id_idx').on(table.workspaceId, table.updatedAt)]
);

export const messages = pgTable(
	'messages',
	{
		id: id(),
		conversationId: uuid('conversation_id')
			.notNull()
			.references(() => conversations.id, { onDelete: 'cascade' }),
		role: messageRole('role').notNull(),
		content: text('content').notNull(),
		createdAt: createdAt(),
	},
	table => [index('messages_conversation_id_idx').on(table.conversationId, table.createdAt)]
);

export const messageCitations = pgTable(
	'message_citations',
	{
		messageId: uuid('message_id')
			.notNull()
			.references(() => messages.id, { onDelete: 'cascade' }),
		chunkId: uuid('chunk_id')
			.notNull()
			.references(() => chunks.id, { onDelete: 'cascade' }),
		/** The citation's number in the answer, from 1. */
		position: integer('position').notNull(),
	},
	table => [primaryKey({ columns: [table.messageId, table.chunkId] }), index('message_citations_chunk_id_idx').on(table.chunkId)]
);
