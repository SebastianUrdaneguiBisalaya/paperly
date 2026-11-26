/**
 * Conversation context of a report asked from the chat: a compact digest of
 * the messages, and the chunks the answers cited as sources that come before
 * the retrieved ones. Built without a model call.
 *
 * @module
 */

import { MAX_REPORT_SOURCES, type ReportSource } from './generate-report';

/** Longest digest sent to the model. */
export const MAX_CONVERSATION_CHARS = 12_000;

/** Longest part of one message kept in the digest. */
export const MAX_DIGEST_MESSAGE_CHARS = 1500;

/** A message of the conversation. */
export interface ConversationMessage {
	readonly content: string;
	readonly role: 'user' | 'assistant';
}

/**
 * A digest of the conversation, oldest first: one `User:` / `Assistant:` line
 * per message, each cut to {@link MAX_DIGEST_MESSAGE_CHARS}, without the
 * answers' `[n]` markers. When it exceeds `maxChars`, the oldest messages are
 * left out, since the latest ones usually say what the report is about.
 *
 * @param messages - The conversation, oldest first.
 * @param maxChars - The budget. Defaults to {@link MAX_CONVERSATION_CHARS}.
 */
export function conversationDigest(messages: readonly ConversationMessage[], maxChars = MAX_CONVERSATION_CHARS): string {
	const lines: string[] = [];
	let used = 0;
	for (const message of [...messages].reverse()) {
		const text = cut(message.content.replaceAll(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, '').trim(), MAX_DIGEST_MESSAGE_CHARS);
		if (!text) continue;
		const line = `${message.role === 'user' ? 'User' : 'Assistant'}: ${text}`;
		if (used + line.length > maxChars) break;
		lines.push(line);
		used += line.length + 1;
	}
	return lines.reverse().join('\n');
}

/**
 * Sources of a report: the conversation's cited chunks first, then the
 * retrieved ones, without duplicates (same document, page and blocks), at most `max`.
 *
 * @param cited - Chunks cited in the conversation, in order of first citation.
 * @param retrieved - Chunks retrieved for the report title, best first.
 * @param max - Defaults to {@link MAX_REPORT_SOURCES}.
 */
export function mergeSources(cited: readonly ReportSource[], retrieved: readonly ReportSource[], max = MAX_REPORT_SOURCES): readonly ReportSource[] {
	const merged = new Map<string, ReportSource>();
	for (const source of [...cited, ...retrieved]) {
		const { blockIds, documentId, page } = source.citation;
		const key = `${documentId}:${page}:${blockIds.join(',')}`;
		if (!merged.has(key)) merged.set(key, source);
		if (merged.size === max) break;
	}
	return [...merged.values()];
}

function cut(text: string, max: number): string {
	return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
