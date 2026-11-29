'use client';

/**
 * The live chat of a conversation: `useChat` over `POST .../messages`
 * (streamed), merged with the stored history so both show as one list. A
 * stored question without an answer (e.g. the first message, stored with the
 * conversation) is answered with `POST .../answer`.
 *
 * @module
 */

import { useChat } from '@ai-sdk/react';
import { API_ERROR_CODES } from '@paperly/api';
import { type InfiniteData, useQueryClient } from '@tanstack/react-query';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useEffect, useMemo, useRef } from 'react';
import { z } from 'zod';
import { accountKeys } from '../account/me';
import type { ClientErrorCode } from '../api/errors';
import { type ConversationPage, conversationKeys, conversationPath } from './conversations';
import { type ChatEntry, fromStoredMessage, fromUIMessage } from './entries';
import { type ChatSelection, chatSelectionSchema, type SelectionInput, selectionInput } from './selection-schema';

/** A stored question that has no answer yet. */
export interface PendingQuestion {
	readonly id: string;
	/** What it is about, so its chips show while it is answered. */
	readonly selections: readonly ChatSelection[];
	readonly text: string;
}

/**
 * The newest stored message when it is a question without an answer, e.g.
 * the first message of a new conversation; `null` otherwise.
 *
 * @param data - The loaded history; its first page holds the newest messages, oldest first.
 */
export function pendingQuestion(data: InfiniteData<ConversationPage> | undefined): PendingQuestion | null {
	const newest = data?.pages[0]?.messages.items.at(-1);
	return newest?.role === 'user' ? { id: newest.id, selections: newest.selections, text: newest.content } : null;
}

/**
 * The documents of the newest question of the loaded history, to reopen them
 * as tabs; `null` when it has none (e.g. questions sent before documents were selected).
 *
 * @param data - The loaded history; its first page holds the newest messages, oldest first.
 */
export function lastQuestionDocuments(data: InfiniteData<ConversationPage> | undefined): readonly string[] | null {
	for (const page of data?.pages ?? []) {
		const question = page.messages.items.findLast(message => message.role === 'user');
		if (question) return question.documentIds?.length ? question.documentIds : null;
	}
	return null;
}

/** The text of an entry, to compare a live message with its stored copy. */
function entryText(entry: ChatEntry): string {
	return entry.parts
		.flatMap(part => (part.type === 'text' ? [part.text] : []))
		.join('')
		.trim();
}

/**
 * The stored history followed by the live messages that are not stored yet.
 * Once a live message is stored and the history refetched, its stored copy
 * (same role and text, among the latest ones) replaces it.
 *
 * @param history - The stored messages, oldest first.
 * @param live - The messages of this session, oldest first.
 */
export function mergeEntries(history: readonly ChatEntry[], live: readonly ChatEntry[]): readonly ChatEntry[] {
	const recent = history.slice(-live.length * 2);
	const stored = new Set(recent.map(entry => `${entry.role}:${entryText(entry)}`));
	return [...history, ...live.filter(entry => !stored.has(`${entry.role}:${entryText(entry)}`))];
}

/** The stored messages of the loaded pages, oldest first (each page is newer than the next one). */
export function historyEntries(data: InfiniteData<ConversationPage> | undefined): readonly ChatEntry[] {
	if (!data) return [];
	return data.pages.toReversed().flatMap(page => page.messages.items.map(fromStoredMessage));
}

const failureSchema = z.object({ error: z.object({ code: z.enum(API_ERROR_CODES), message: z.string() }), ok: z.literal(false) });

/**
 * The envelope code of a failed send: the transport throws the response body,
 * which is the `@paperly/api` envelope for failures before the stream.
 */
export function chatErrorCode(error: Error | undefined): ClientErrorCode | null {
	if (!error) return null;
	try {
		const parsed = failureSchema.safeParse(JSON.parse(error.message));
		return parsed.success ? parsed.data.error.code : 'network_error';
	} catch {
		return 'network_error';
	}
}

const questionMetadataSchema = z.object({ documentIds: z.array(z.string()).readonly(), selections: z.array(chatSelectionSchema).readonly() });

/** The body of sending the last user message: its text, and its documents and selections from its metadata. */
function lastUserBody(messages: readonly UIMessage[]): { readonly content: string; readonly documentIds: readonly string[]; readonly selections: readonly SelectionInput[] } {
	const last = messages.findLast(message => message.role === 'user');
	const content = last?.parts.flatMap(part => (part.type === 'text' ? [part.text] : [])).join('') ?? '';
	const metadata = questionMetadataSchema.safeParse(last?.metadata);
	if (!metadata.success) return { content, documentIds: [], selections: [] };
	const { documentIds, selections } = metadata.data;
	return { content, documentIds, selections: selections.map(selectionInput) };
}

/** The live chat of a conversation. */
export interface ConversationChat {
	/** Why the last send failed, as an envelope code; `null` when it did not. */
	readonly errorCode: ClientErrorCode | null;
	/** The live messages of this session, oldest first; merge them with {@link mergeEntries}. */
	readonly live: readonly ChatEntry[];
	/** Sends a question about the given documents (the open tabs), with the selections it is about. */
	readonly send: (text: string, documentIds: readonly string[], selections: readonly ChatSelection[]) => void;
	readonly status: 'submitted' | 'streaming' | 'ready' | 'error';
	readonly stop: () => void;
}

/**
 * Chats in a conversation. When an answer ends, the conversation (marked
 * stale, without refetching while it is open), the conversations lists (their
 * order) and the account (credits) are invalidated.
 *
 * @param pending - The stored question without an answer, from {@link pendingQuestion}; it is answered once, when the chat is idle and empty.
 */
export function useConversationChat(workspaceId: string, conversationId: string, pending: PendingQuestion | null): ConversationChat {
	const queryClient = useQueryClient();

	const transport = useMemo(
		() =>
			new DefaultChatTransport({
				api: `${conversationPath(workspaceId, conversationId)}/messages`,
				// Answering a stored question (a regenerate of it) does not send it again.
				prepareSendMessagesRequest: ({ messages, trigger }) =>
					trigger === 'regenerate-message' ? { api: `${conversationPath(workspaceId, conversationId)}/answer`, body: {} } : { body: lastUserBody(messages) },
			}),
		[conversationId, workspaceId]
	);
	const chat = useChat({
		id: conversationId,
		onFinish: () =>
			void Promise.all([
				// The open chat already shows the answer; the history refetches the next time it opens.
				queryClient.invalidateQueries({ queryKey: conversationKeys.detail(workspaceId, conversationId), refetchType: 'none' }),
				queryClient.invalidateQueries({ queryKey: conversationKeys.lists(workspaceId) }),
				queryClient.invalidateQueries({ queryKey: accountKeys.all }),
			]),
		transport,
	});
	const { regenerate, sendMessage, setMessages } = chat;
	const answered = useRef<string | null>(null);
	const idle = chat.status === 'ready' && chat.messages.length === 0;
	const pendingId = pending?.id ?? null;
	const pendingText = pending?.text ?? '';
	const pendingSelections = pending?.selections;

	useEffect(() => {
		// Asked once per question, so a second run of the effect (Strict Mode) does not ask twice.
		if (pendingId === null || !idle || answered.current === pendingId) return;
		answered.current = pendingId;
		// The stored question becomes the chat's message, then regenerating it asks `.../answer` for its answer.
		setMessages([{ id: pendingId, metadata: pendingSelections?.length ? { selections: pendingSelections } : undefined, parts: [{ text: pendingText, type: 'text' }], role: 'user' }]);
		void regenerate();
	}, [idle, pendingId, pendingSelections, pendingText, regenerate, setMessages]);

	const live = useMemo(() => chat.messages.map(fromUIMessage), [chat.messages]);
	return {
		errorCode: chat.status === 'error' ? chatErrorCode(chat.error) : null,
		live,
		send: (text, documentIds, selections) => void sendMessage({ metadata: { documentIds, selections }, text }),
		status: chat.status,
		stop: () => void chat.stop(),
	};
}
