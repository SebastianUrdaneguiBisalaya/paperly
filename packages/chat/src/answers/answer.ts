/**
 * Answering a message: checks credits, retrieves sources with `@paperly/rag`,
 * streams the model's answer and, when it ends, stores it with its citations
 * and records the usage.
 *
 * @module
 */

import { type CatalogModel, computeCost, fromLanguageModelUsage, languageModel, selectModel } from '@paperly/ai';
import { can, type WorkspaceAccess } from '@paperly/auth';
import { checkQuota, recordUsage, type UsageFeature } from '@paperly/billing';
import { db } from '@paperly/database';
import { conversations, messageCitations, messages } from '@paperly/database/schema';
import { searchWorkspace } from '@paperly/rag';
import { createUIMessageStream, createUIMessageStreamResponse, isStepCount, type LanguageModelUsage, type ModelMessage, streamText } from 'ai';
import { desc, eq } from 'drizzle-orm';
import { findConversation } from '../conversations/conversations';
import { attempt, type ChatResult, failure, fromBilling, success } from '../errors';
import { type ChatSource, citedSources, toSources } from './citations';
import { type MessagePart, messagePartsSchema, partsText, stepsToParts, toModelMessages } from './parts';
import { chatSystem } from './prompts';
import { REPORT_TOOLS_RULES, reportTools } from './report-tools';
import type { SendMessageBody } from './schemas';

/** Previous messages sent to the model with each question. */
export const HISTORY_MESSAGES = 20;

/** Most model steps per answer: a report tool call, then the answer. */
export const MAX_ANSWER_STEPS = 4;

/** Chunks retrieved for each question. */
export const SOURCES_PER_ANSWER = 8;

/** The message shown when the stream fails; details are only logged. */
const STREAM_ERROR_MESSAGE = 'The answer could not be completed. Please try again.';

/**
 * Answers a message of a conversation as a streamed UI message response
 * (AI SDK `useChat` protocol). Before the answer it writes a `data-sources`
 * part with the numbered sources, so the client can resolve every `[n]`.
 *
 * Members who may write reports also get the report tools (`listReports`,
 * `createReport`, `reviseReport`); their results stream as tool parts with
 * the run to follow.
 *
 * Pre-stream failures are returned as results; once the stream starts, the
 * user message is stored, and the answer, its citations and the usage are
 * stored when the model ends, even if the client disconnects.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param conversationId - The conversation.
 * @param body - The question and the optional model.
 * @returns The streamed response, or `not_found`, `quota_exceeded`, `invalid_model`, or a `*_error`.
 */
export async function answerMessage(access: WorkspaceAccess, conversationId: string, body: SendMessageBody): Promise<ChatResult<Response>> {
	const conversation = await findConversation(access, conversationId);
	if (!conversation.ok) return conversation;

	const quota = await checkQuota(access.userId, { kind: 'ai_request' });
	if (!quota.ok) return fromBilling(quota.error);

	const catalog = await selectModel('chat', body.model);
	if (!catalog.ok) {
		const invalid = catalog.error.code === 'unknown_model' || catalog.error.code === 'unsupported_capability';
		return failure(invalid ? 'invalid_model' : 'ai_error', invalid ? 'The model is not an available chat model.' : catalog.error.message, catalog.error);
	}
	const model = languageModel(catalog.data);
	if (!model.ok) return failure('ai_error', model.error.message, model.error);

	const history = await loadHistory(conversationId);
	if (!history.ok) return history;

	const found = await searchWorkspace({ query: body.content, topK: SOURCES_PER_ANSWER, workspaceId: access.workspaceId });
	if (!found.ok) return failure('ai_error', found.error.message, found.error);
	const recorded = await recordUsage({ cost: found.data.cost, feature: 'embedding', provider: found.data.provider, userId: access.userId, workspaceId: access.workspaceId });
	if (!recorded.ok) console.error('[chat] Could not record the query embedding usage.', recorded.error);

	const stored = await attempt('Could not store the message.', () => db.insert(messages).values({ content: body.content, conversationId, role: 'user' }));
	if (!stored.ok) return stored;

	const sources = toSources(found.data.results);
	// The report tools are offered only to members who may write reports.
	const withReports = can(access.role, 'reports:write');
	const system = chatSystem(found.data.results);
	const result = streamText({
		messages: [...history.data, { content: body.content, role: 'user' }],
		model: model.data,
		onEnd: async ({ steps, totalUsage }) => {
			await saveAnswer(conversationId, stepsToParts(steps.map(step => step.content)), sources);
			await recordModelUsage(access, catalog.data, totalUsage, 'chat');
		},
		stopWhen: isStepCount(MAX_ANSWER_STEPS),
		system: withReports ? `${system}\n\n${REPORT_TOOLS_RULES}` : system,
		...(withReports ? { tools: reportTools(access, conversationId) } : {}),
	});
	// Keeps generating after a client disconnect, so `onEnd` always stores the answer and its usage.
	void result.consumeStream();

	const stream = createUIMessageStream({
		execute: ({ writer }) => {
			writer.write({ type: 'start' });
			writer.write({ data: sources, type: 'data-sources' });
			writer.merge(result.toUIMessageStream({ sendStart: false }));
		},
		onError: error => {
			console.error('[chat] The answer stream failed.', error);
			return STREAM_ERROR_MESSAGE;
		},
	});
	return success(createUIMessageStreamResponse({ stream }));
}

/** The last {@link HISTORY_MESSAGES} messages, oldest first, as model messages with earlier tool calls and results. */
async function loadHistory(conversationId: string): Promise<ChatResult<readonly ModelMessage[]>> {
	const rows = await attempt('Could not load the history.', () =>
		db
			.select({ content: messages.content, parts: messages.parts, role: messages.role })
			.from(messages)
			.where(eq(messages.conversationId, conversationId))
			.orderBy(desc(messages.createdAt), desc(messages.id))
			.limit(HISTORY_MESSAGES)
	);
	if (!rows.ok) return rows;
	return success(toModelMessages([...rows.data].reverse()));
}

/**
 * Stores the answer with its parts (only when it used tools) and the sources
 * its text cites, and refreshes the conversation; failures are logged.
 */
async function saveAnswer(conversationId: string, parts: readonly MessagePart[], sources: readonly ChatSource[]): Promise<void> {
	const validated = messagePartsSchema.safeParse(parts);
	if (!validated.success) return console.error('[chat] The answer parts are invalid.', validated.error);
	const text = partsText(validated.data);
	const withTools = validated.data.some(part => part.type === 'tool');
	const saved = await attempt('Could not store the answer.', () =>
		db.transaction(async tx => {
			const [answer] = await tx
				.insert(messages)
				.values({ content: text, conversationId, parts: withTools ? validated.data : null, role: 'assistant' })
				.returning({ id: messages.id });
			if (!answer) throw new Error('The answer insert returned no row.');
			const cited = citedSources(text, sources);
			if (cited.length > 0) await tx.insert(messageCitations).values(cited.map(source => ({ chunkId: source.chunkId, messageId: answer.id, position: source.number })));
			await tx.update(conversations).set({ updatedAt: new Date() }).where(eq(conversations.id, conversationId));
		})
	);
	if (!saved.ok) console.error('[chat] Could not store the answer.', saved.error);
}

/** Records the tokens of the answer for the user; failures are logged. */
async function recordModelUsage(access: WorkspaceAccess, catalog: CatalogModel, usage: LanguageModelUsage, feature: UsageFeature): Promise<void> {
	const cost = computeCost(catalog, fromLanguageModelUsage(usage));
	if (!cost.ok) return console.error('[chat] Could not compute the usage cost.', cost.error);
	const recorded = await recordUsage({ cost: cost.data, feature, provider: catalog.provider, userId: access.userId, workspaceId: access.workspaceId });
	if (!recorded.ok) console.error('[chat] Could not record the usage.', recorded.error);
}
