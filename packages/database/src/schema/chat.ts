/**
 * Chat history: conversations, their messages and the chunks each answer cites.
 *
 * @module
 */

import { index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';
import { createdAt, id, updatedAt } from './columns';
import { chunks } from './rag';
import { workspaces } from './workspaces';

export const messageRole = pgEnum('message_role', ['user', 'assistant']);

/** A JSON value stored in a message part. */
export type MessageJson = string | number | boolean | null | readonly MessageJson[] | { readonly [key: string]: MessageJson };

/**
 * A part of an assistant answer, in order: its text, or a tool call with its
 * input and its result (or error). Validate it with the chat package schema
 * before writing; tool results never hold access tokens.
 */
export type StoredMessagePart =
	| { readonly text: string; readonly type: 'text' }
	| {
			readonly error: string | null;
			readonly input: MessageJson;
			readonly output: MessageJson;
			readonly toolCallId: string;
			readonly toolName: string;
			readonly type: 'tool';
	  };

export const conversations = pgTable(
	'conversations',
	{
		id: id(),
		workspaceId: uuid('workspace_id')
			.notNull()
			.references(() => workspaces.id, { onDelete: 'cascade' }),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		/** `null` until one is generated or set. */
		title: text('title'),
		/** When an answer started being generated; `null` when none is. Claimed before generating, so the same question is not answered twice. */
		answeringSince: timestamp('answering_since', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	table => [index('conversations_workspace_id_idx').on(table.workspaceId, table.updatedAt, table.id)]
);

/** Text the user selected in the document viewer and asked about. */
export interface MessageTextSelection {
	readonly documentId: string;
	/** The document's name when the message was sent. */
	readonly documentName: string;
	readonly kind: 'text';
	readonly lines: number;
	/** The page, from 1. */
	readonly page: number;
	readonly text: string;
}

/** A figure or an area of a page the user selected in the viewer, uploaded as an image, and asked about. */
export interface MessageImageSelection {
	/** The figure's description from its block; `null` for an area. */
	readonly description: string | null;
	readonly documentId: string;
	readonly documentName: string;
	/** The S3 key of the uploaded image, inside the document's selections. */
	readonly key: string;
	readonly kind: 'image';
	readonly page: number;
	/** A figure the viewer found, or an area the user drew. */
	readonly source: 'figure' | 'area';
}

/** What a question is about, selected in the viewer, stored with the user's message. */
export type MessageSelection = MessageTextSelection | MessageImageSelection;

export const messages = pgTable(
	'messages',
	{
		id: id(),
		conversationId: uuid('conversation_id')
			.notNull()
			.references(() => conversations.id, { onDelete: 'cascade' }),
		role: messageRole('role').notNull(),
		/** The plain text, for every message. */
		content: text('content').notNull(),
		/** The parts of an assistant answer (text and tool calls, in order); `null` for user messages and answers without tools. */
		parts: jsonb('parts').$type<readonly StoredMessagePart[]>(),
		/** What the user selected in the viewer and asked about, in the order it was added; empty for other messages. */
		selections: jsonb('selections').$type<readonly MessageSelection[]>().default([]).notNull(),
		/** The documents a question was asked about (the open tabs), in tab order; `null` for answers and older questions. */
		documentIds: uuid('document_ids').array(),
		createdAt: createdAt(),
	},
	table => [index('messages_conversation_id_idx').on(table.conversationId, table.createdAt, table.id)]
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
