'use client';

/**
 * The live chat of a conversation: `useChat` over `POST .../messages`
 * (streamed), merged with the stored history so both show as one list.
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

/** First messages of conversations created from the composer, sent once their chat mounts. */
const firstMessages = new Map<string, string>();

/** Queues the first message of a new conversation; its chat sends it when it mounts. */
export function queueFirstMessage(conversationId: string, text: string): void {
	firstMessages.set(conversationId, text);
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

function lastUserText(messages: readonly UIMessage[]): string {
	const last = messages.findLast(message => message.role === 'user');
	return last?.parts.flatMap(part => (part.type === 'text' ? [part.text] : [])).join('') ?? '';
}

/** The live chat of a conversation. */
export interface ConversationChat {
	/** Why the last send failed, as an envelope code; `null` when it did not. */
	readonly errorCode: ClientErrorCode | null;
	/** The live messages of this session, oldest first; merge them with {@link mergeEntries}. */
	readonly live: readonly ChatEntry[];
	readonly send: (text: string) => void;
	readonly status: 'submitted' | 'streaming' | 'ready' | 'error';
	readonly stop: () => void;
}

/**
 * Chats in a conversation. When an answer ends, the conversation (marked
 * stale, without refetching while it is open), the conversations lists (their
 * order) and the account (credits) are invalidated.
 *
 * @param model - The chat model to answer with; `null` for the default one.
 */
export function useConversationChat(workspaceId: string, conversationId: string, model: string | null): ConversationChat {
	const queryClient = useQueryClient();
	const modelRef = useRef(model);
	useEffect(() => {
		modelRef.current = model;
	}, [model]);

	const transport = useMemo(
		() =>
			new DefaultChatTransport({
				api: `${conversationPath(workspaceId, conversationId)}/messages`,
				prepareSendMessagesRequest: ({ messages }) => ({ body: { content: lastUserText(messages), ...(modelRef.current ? { model: modelRef.current } : {}) } }),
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
	const { sendMessage } = chat;

	useEffect(() => {
		const first = firstMessages.get(conversationId);
		if (first === undefined) return;
		// Removed before sending, so a second mount (Strict Mode) does not send it twice.
		firstMessages.delete(conversationId);
		void sendMessage({ text: first });
	}, [conversationId, sendMessage]);

	const live = useMemo(() => chat.messages.map(fromUIMessage), [chat.messages]);
	return {
		errorCode: chat.status === 'error' ? chatErrorCode(chat.error) : null,
		live,
		send: text => void sendMessage({ text }),
		status: chat.status,
		stop: () => void chat.stop(),
	};
}
