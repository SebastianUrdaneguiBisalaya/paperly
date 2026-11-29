/**
 * Conversations of a workspace and their history. Every function expects a
 * {@link WorkspaceAccess} from `requireWorkspaceAccess` and filters by its
 * `workspaceId`.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { afterCursor, countOf, cursorTimestamp, escapeLike, type Page, toPage } from '@paperly/database/pagination';
import { chunks, conversations, documents, type MessageSelection, messageCitations, type messageRole, messages } from '@paperly/database/schema';
import { and, asc, count, desc, eq, ilike, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { questionDocuments } from '../answers/documents';
import type { MessagePart } from '../answers/parts';
import { deleteSelectionImages, resolveSelection } from '../answers/selection';
import { attempt, type ChatResult, failure, success } from '../errors';
import { type ConversationMessagesQuery, type CreateConversationBody, type ListConversationsQuery, type RenameConversationBody, titleFromMessage } from './schemas';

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
	/** The documents a question was asked about, in tab order; `null` for answers and questions sent before documents were selected. */
	readonly documentIds: readonly string[] | null;
	readonly id: string;
	/** The answer's parts in order (text and tool calls with their results); a user message or an answer without tools is one text part. */
	readonly parts: readonly MessagePart[];
	readonly role: MessageRole;
	/** What a question was about, selected in the viewer; `null` otherwise. */
	readonly selection: MessageSelection | null;
}

/**
 * A conversation with one page of its messages: the latest ones on the first
 * request, then older pages with `cursor`. The items of each page are oldest
 * first; `nextCursor` loads the page before them, `null` at the first message.
 */
export interface ConversationHistory extends ConversationSummary {
	readonly messages: Page<ChatMessage>;
}

const summaryColumns = { createdAt: conversations.createdAt, id: conversations.id, title: conversations.title, updatedAt: conversations.updatedAt };

const conversationIdSchema = z.uuid();

/**
 * Creates a conversation owned by the session user with its first message,
 * in one transaction: neither exists without the other. The conversation is
 * titled after the message. The answer is asked for afterwards with
 * `answerPendingMessage`, since it streams for longer than a transaction should last.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param body - The first message, with its documents and selection.
 * @returns The conversation, `not_found` when a document is not in the workspace, or `conflict` when none of them is processed yet.
 */
export async function createConversation(access: WorkspaceAccess, body: CreateConversationBody): Promise<ChatResult<ConversationSummary>> {
	const documents = await questionDocuments(access, body.documentIds);
	if (!documents.ok) return documents;
	const selection = body.selection ? await resolveSelection(access, body.selection) : null;
	if (selection && !selection.ok) return selection;
	return await attempt('Could not create the conversation.', () =>
		db.transaction(async tx => {
			const [conversation] = await tx
				.insert(conversations)
				.values({ createdBy: access.userId, title: titleFromMessage(body.content), workspaceId: access.workspaceId })
				.returning(summaryColumns);
			if (!conversation) throw new Error('The conversation insert returned no row.');
			await tx
				.insert(messages)
				.values({ content: body.content, conversationId: conversation.id, documentIds: [...documents.data.documentIds], role: 'user', selection: selection?.data ?? null });
			return conversation;
		})
	);
}

/**
 * One page of the conversations of the workspace, most recently active first.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:read')`.
 * @param query - The page (`cursor`, `limit`) and the optional title filter `q`.
 */
export async function listConversations(access: WorkspaceAccess, query: ListConversationsQuery): Promise<ChatResult<Page<ConversationSummary>>> {
	return await attempt('Could not list conversations.', async () => {
		const filters = and(eq(conversations.workspaceId, access.workspaceId), query.q ? ilike(conversations.title, `%${escapeLike(query.q)}%`) : undefined);
		const [rows, counted] = await Promise.all([
			db
				.select({ ...summaryColumns, cursorAt: cursorTimestamp(conversations.updatedAt) })
				.from(conversations)
				.where(and(filters, query.cursor ? afterCursor(conversations.updatedAt, conversations.id, query.cursor) : undefined))
				.orderBy(desc(conversations.updatedAt), desc(conversations.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(conversations).where(filters),
		]);
		return toPage(rows, query.limit, countOf(counted));
	});
}

/**
 * A conversation with one page of its messages and the citations of each
 * answer: the latest messages, or those before `cursor`.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:read')`.
 * @param conversationId - The conversation.
 * @param query - The page (`cursor`, `limit`).
 * @returns The history, or `not_found`.
 */
export async function getConversation(access: WorkspaceAccess, conversationId: string, query: ConversationMessagesQuery): Promise<ChatResult<ConversationHistory>> {
	const conversation = await findConversation(access, conversationId);
	if (!conversation.ok) return conversation;

	const filters = eq(messages.conversationId, conversationId);
	const rows = await attempt('Could not load the messages.', () =>
		Promise.all([
			db
				.select({
					content: messages.content,
					createdAt: messages.createdAt,
					cursorAt: cursorTimestamp(messages.createdAt),
					documentIds: messages.documentIds,
					id: messages.id,
					parts: messages.parts,
					role: messages.role,
					selection: messages.selection,
				})
				.from(messages)
				.where(and(filters, query.cursor ? afterCursor(messages.createdAt, messages.id, query.cursor) : undefined))
				.orderBy(desc(messages.createdAt), desc(messages.id))
				.limit(query.limit + 1),
			db.select({ total: count() }).from(messages).where(filters),
		])
	);
	if (!rows.ok) return rows;

	const page = toPage(rows.data[0], query.limit, countOf(rows.data[1]));
	const citations = await loadCitations(page.items.map(item => item.id));
	if (!citations.ok) return citations;
	return success({
		...conversation.data,
		messages: {
			// Queried newest first to take the latest page; shown oldest first.
			...page,
			items: [...page.items].reverse().map(({ parts, ...item }) => ({ ...item, citations: citations.data.get(item.id) ?? [], parts: parts ?? [{ text: item.content, type: 'text' }] })),
		},
	});
}

/**
 * Renames a conversation. Its `updatedAt` is kept: it tracks the last message,
 * so renaming does not move the conversation to the top of the list.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param conversationId - The conversation.
 * @param body - The new title.
 * @returns The renamed conversation, or `not_found`.
 */
export async function renameConversation(access: WorkspaceAccess, conversationId: string, body: RenameConversationBody): Promise<ChatResult<ConversationSummary>> {
	if (!conversationIdSchema.safeParse(conversationId).success) return failure('not_found', 'Conversation not found.');
	const renamed = await attempt('Could not rename the conversation.', () =>
		db
			.update(conversations)
			// Setting `updatedAt` to itself skips its `$onUpdate`.
			.set({ title: body.title, updatedAt: sql`${conversations.updatedAt}` })
			.where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, access.workspaceId)))
			.returning(summaryColumns)
	);
	if (!renamed.ok) return renamed;
	const [conversation] = renamed.data;
	return conversation ? success(conversation) : failure('not_found', 'Conversation not found.');
}

/**
 * Deletes a conversation with its messages, citations and selected images.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param conversationId - The conversation.
 */
export async function deleteConversation(access: WorkspaceAccess, conversationId: string): Promise<ChatResult<{ readonly id: string }>> {
	const conversation = await findConversation(access, conversationId);
	if (!conversation.ok) return conversation;
	// The images selected in its messages go with it.
	const selections = await attempt('Could not load the selections.', () => db.select({ selection: messages.selection }).from(messages).where(eq(messages.conversationId, conversationId)));
	const deleted = await attempt('Could not delete the conversation.', () =>
		db.delete(conversations).where(and(eq(conversations.id, conversationId), eq(conversations.workspaceId, access.workspaceId)))
	);
	if (!deleted.ok) return deleted;
	if (selections.ok) await deleteSelectionImages(selections.data.map(row => row.selection));
	else console.error('[chat] Could not load the selected images to delete.', selections.error);
	return success({ id: conversationId });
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
