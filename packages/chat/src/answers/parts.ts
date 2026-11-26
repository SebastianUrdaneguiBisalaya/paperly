/**
 * The parts of an assistant answer: built from the model steps when the answer
 * ends, stored with the message, returned in the history and sent back to the
 * model as tool calls and results.
 *
 * @module
 */

import type { StoredMessagePart } from '@paperly/database/schema';
import type { AssistantContent, ModelMessage, StepResult, ToolContent, ToolSet } from 'ai';
import { z } from 'zod';

/** A part of an assistant answer: text, or a tool call with its input and its result or error. */
export type MessagePart = StoredMessagePart;

/** A value the AI SDK does not type (tool inputs, outputs and errors); it goes through Zod before use. */
type Untyped = Parameters<z.ZodType['safeParse']>[0];

/** A JSON value. */
type Json = z.output<ReturnType<typeof z.json>>;

/** Keys removed from tool results before they are stored: access tokens expire and must not persist. */
const SECRET_KEYS = new Set(['token']);

/** One part of an assistant answer. */
export const messagePartSchema: z.ZodType<MessagePart> = z.discriminatedUnion('type', [
	z.object({ text: z.string(), type: z.literal('text') }),
	z.object({ error: z.string().nullable(), input: z.json(), output: z.json(), toolCallId: z.string(), toolName: z.string(), type: z.literal('tool') }),
]);

/** The parts of an assistant answer. */
export const messagePartsSchema = z.array(messagePartSchema).readonly();

/** A step's content, as the AI SDK reports it. */
export type StepContent = StepResult<ToolSet>['content'][number];

/** A stored message, as the history needs it. */
export interface StoredMessage {
	readonly content: string;
	readonly parts: readonly MessagePart[] | null;
	readonly role: 'user' | 'assistant';
}

/**
 * The parts of an answer, in order: consecutive text is joined, empty text is
 * dropped, and every tool result or error becomes a `tool` part without its
 * access tokens. Other content (reasoning, sources) is not stored.
 *
 * @param steps - The content of each model step, in order.
 */
export function stepsToParts(steps: readonly (readonly StepContent[])[]): readonly MessagePart[] {
	const parts: MessagePart[] = [];
	for (const part of steps.flat()) {
		if (part.type === 'text') {
			const last = parts.at(-1);
			if (last?.type === 'text') parts[parts.length - 1] = { text: `${last.text}${part.text}`, type: 'text' };
			else parts.push({ text: part.text, type: 'text' });
		} else if (part.type === 'tool-result' || part.type === 'tool-error') {
			parts.push({
				error: part.type === 'tool-error' ? errorMessage(part.error) : null,
				input: toJson(part.input),
				output: part.type === 'tool-result' ? withoutSecrets(toJson(part.output)) : null,
				toolCallId: part.toolCallId,
				toolName: part.toolName,
				type: 'tool',
			});
		}
	}
	return parts.flatMap(part => (part.type === 'text' && !part.text.trim() ? [] : [part.type === 'text' ? { text: part.text.trim(), type: 'text' } : part]));
}

/**
 * The plain text of an answer: its text parts, separated by blank lines.
 *
 * @param parts - The answer's parts.
 */
export function partsText(parts: readonly MessagePart[]): string {
	return parts
		.flatMap(part => (part.type === 'text' ? [part.text] : []))
		.join('\n\n')
		.trim();
}

/**
 * The model messages of the history: user messages as text; answers with
 * parts as assistant messages with their tool calls, each followed by a tool
 * message with the results, so the model knows what its tools already did.
 *
 * @param messages - The stored messages, oldest first.
 */
export function toModelMessages(messages: readonly StoredMessage[]): readonly ModelMessage[] {
	return messages.flatMap<ModelMessage>(message => {
		if (message.role === 'user') return [{ content: message.content, role: 'user' }];
		if (!message.parts || message.parts.length === 0) return [{ content: message.content, role: 'assistant' }];

		const result: ModelMessage[] = [];
		let assistant: Exclude<AssistantContent, string>[number][] = [];
		let results: ToolContent[number][] = [];
		const flush = (): void => {
			if (assistant.length > 0) result.push({ content: assistant, role: 'assistant' });
			if (results.length > 0) result.push({ content: results, role: 'tool' });
			assistant = [];
			results = [];
		};
		for (const part of message.parts) {
			if (part.type === 'text') {
				if (results.length > 0) flush();
				assistant.push({ text: part.text, type: 'text' });
				continue;
			}
			assistant.push({ input: part.input, toolCallId: part.toolCallId, toolName: part.toolName, type: 'tool-call' });
			results.push({
				output: part.error === null ? { type: 'json', value: part.output } : { type: 'error-text', value: part.error },
				toolCallId: part.toolCallId,
				toolName: part.toolName,
				type: 'tool-result',
			});
		}
		flush();
		return result;
	});
}

/** Parses a value the AI SDK reports as JSON; anything else is stored as `null`. */
function toJson(value: Untyped): Json {
	const parsed = z.json().safeParse(value);
	return parsed.success ? parsed.data : null;
}

function withoutSecrets(value: Json): Json {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
	return Object.fromEntries(Object.entries(value).filter(([key]) => !SECRET_KEYS.has(key)));
}

function errorMessage(error: Untyped): string {
	return error instanceof Error ? error.message : 'The tool failed.';
}
