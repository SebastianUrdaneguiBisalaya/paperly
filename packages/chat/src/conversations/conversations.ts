/**
 * Conversations of a workspace and their history. Every function expects a
 * {@link WorkspaceAccess} from `requireWorkspaceAccess` and filters by its
 * `workspaceId`.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { chunks, conversations, documents, messageCitations, type messageRole, messages } from '@paperly/database/schema';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { MessagePart } from '../answers/parts';
import { attempt, type ChatResult, failure, success } from '../errors';
import type { CreateConversationBody } from './schemas';

/** Who wrote a message. */
export type MessageRole = (typeof messageRole.enumValues)[number];

/** A conversation as listed in its workspace. */
export interface ConversationSummary {
	readonly createdAt: Date;
	readonly id: string;
	/** `null` until one is set. */
	readonly title: string | null;
	/** When the last message was added. */
	readonly updatedAt: Date;
}

/** A chunk an answer cites, with what the viewer needs to highlight it. */
export interface MessageCitation {
	readonly blockIds: readonly string[];
	readonly chunkId: string;
	readonly documentId: string;
	readonly documentName: string;
	/** The page the chunk starts on. */
	readonly page: number;
	/** The citation's number in the answer (`[n]`), from 1. */
	readonly position: number;
}

/** A stored message. */
export interface ChatMessage {
	/** Citations of an assistant answer, by position; empty for user messages. */
	readonly citations: readonly MessageCitation[];
	readonly content: string;
	readonly createdAt: Date;
	readonly id: string;
	/** The answer's parts in order (text and tool calls with their results); a user message or an answer without tools is one text part. */
	readonly parts: readonly MessagePart[];
	readonly role: MessageRole;
}

/** A conversation with its messages, oldest first. */
export interface ConversationHistory extends ConversationSummary {
	readonly messages: readonly ChatMessage[];
}

const summaryColumns = { createdAt: conversations.createdAt, id: conversations.id, title: conversations.title, updatedAt: conversations.updatedAt };

const conversationIdSchema = z.uuid();

/**
 * Creates a conversation owned by the session user.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param body - The optional title.
 */
export async function createConversation(access: WorkspaceAccess, body: CreateConversationBody): Promise<ChatResult<ConversationSummary>> {
	const created = await attempt('Could not create the conversation.', () =>
		db
			.insert(conversations)
			.values({ createdBy: access.userId, title: body.title ?? null, workspaceId: access.workspaceId })
			.returning(summaryColumns)
	);
	if (!created.ok) return created;
	const [conversation] = created.data;
	return conversation ? success(conversation) : failure('database_error', 'The conversation insert returned no row.');
}

/**
 * The conversations of the workspace, most recently active first.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:read')`.
 */
export async function listConversations(access: WorkspaceAccess): Promise<ChatResult<readonly ConversationSummary[]>> {
	return await attempt('Could not list conversations.', () =>
		db.select(summaryColumns).from(conversations).where(eq(conversations.workspaceId, access.workspaceId)).orderBy(desc(conversations.updatedAt))
	);
}

/**
 * A conversation with every message and the citations of each answer.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:read')`.
 * @param conversationId - The conversation.
 * @returns The history, or `not_found`.
 */
export async function getConversation(access: WorkspaceAccess, conversationId: string): Promise<ChatResult<ConversationHistory>> {
	const conversation = await findConversation(access, conversationId);
	if (!conversation.ok) return conversation;

	const rows = await attempt('Could not load the messages.', () =>
		db
			.select({ content: messages.content, createdAt: messages.createdAt, id: messages.id, parts: messages.parts, role: messages.role })
			.from(messages)
			.where(eq(messages.conversationId, conversationId))
			.orderBy(asc(messages.createdAt))
	);
	if (!rows.ok) return rows;

	const citations = await loadCitations(rows.data.map(row => row.id));
	if (!citations.ok) return citations;
	return success({
		...conversation.data,
		messages: rows.data.map(({ parts, ...row }) => ({ ...row, citations: citations.data.get(row.id) ?? [], parts: parts ?? [{ text: row.content, type: 'text' }] })),
	});
}

/**
 * Deletes a conversation with its messages and citations.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param conversationId - The conversation.
 */
export async function deleteConversation(access: WorkspaceAccess, conversationId: string): Promise<ChatResult<{ readonly id: string }>> {
	const conversation = await findConversation(access, conversationId);
	if (!conversation.ok) return conversation;
	const deleted = await attempt('Could not delete the conversation.', () =>
		db.delete(conversations).where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, access.workspaceId)))
	);
	return deleted.ok ? success({ id: conversationId }) : deleted;
}

/**
 * Loads a conversation of the workspace. Malformed ids are `not_found`.
 *
 * @param access - From `requireWorkspaceAccess`.
 * @param conversationId - The id from the request.
 */
export async function findConversation(access: WorkspaceAccess, conversationId: string): Promise<ChatResult<ConversationSummary>> {
	if (!conversationIdSchema.safeParse(conversationId).success) return failure('not_found', 'Conversation not found.');
	const rows = await attempt('Could not load the conversation.', () =>
		db
			.select(summaryColumns)
			.from(conversations)
			.where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [conversation] = rows.data;
	return conversation ? success(conversation) : failure('not_found', 'Conversation not found.');
}

/** The citations of the given messages, grouped by message and sorted by position. */
async function loadCitations(messageIds: readonly string[]): Promise<ChatResult<ReadonlyMap<string, readonly MessageCitation[]>>> {
	if (messageIds.length === 0) return success(new Map());
	const rows = await attempt('Could not load the citations.', () =>
		db
			.select({
				blockIds: chunks.blockIds,
				chunkId: messageCitations.chunkId,
				documentId: chunks.documentId,
				documentName: documents.name,
				messageId: messageCitations.messageId,
				page: chunks.page,
				position: messageCitations.position,
			})
			.from(messageCitations)
			.innerJoin(chunks, eq(chunks.id, messageCitations.chunkId))
			.innerJoin(documents, eq(documents.id, chunks.documentId))
			.where(inArray(messageCitations.messageId, [...messageIds]))
			.orderBy(asc(messageCitations.position))
	);
	if (!rows.ok) return rows;
	const grouped = new Map<string, MessageCitation[]>();
	for (const { messageId, ...citation } of rows.data) grouped.set(messageId, [...(grouped.get(messageId) ?? []), citation]);
	return success(grouped);
}
