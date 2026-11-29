/**
 * Answering a message: claims the conversation, checks credits, retrieves
 * sources from the documents the question is about with `@paperly/rag`, streams the model's answer and, when it ends,
 * stores it with its citations, records the usage and releases the claim.
 *
 * @module
 */

import { type CatalogModel, computeCost, fromLanguageModelUsage, languageModel, selectModel } from '@paperly/ai';
import { can, type WorkspaceAccess } from '@paperly/auth';
import { checkQuota, recordUsage, type UsageFeature } from '@paperly/billing';
import { db } from '@paperly/database';
import { conversations, type MessageSelection, messageCitations, messages } from '@paperly/database/schema';
import { searchWorkspace } from '@paperly/rag';
import { createUIMessageStream, createUIMessageStreamResponse, isStepCount, type LanguageModelUsage, type ModelMessage, streamText } from 'ai';
import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm';
import { findConversation } from '../conversations/conversations';
import { attempt, type ChatResult, failure, fromBilling, success } from '../errors';
import { type ChatSource, citedSources, toSources } from './citations';
import { type QuestionDocuments, questionDocuments } from './documents';
import { type MessagePart, messagePartsSchema, partsText, stepsToParts, toModelMessages } from './parts';
import { chatSystem } from './prompts';
import { REPORT_TOOLS_RULES, reportTools } from './report-tools';
import type { SendMessageBody } from './schemas';
import { resolveSelections, selectionImageUrl } from './selection';
import { selectionsQuery, withSelections } from './selection-text';

/** Previous messages sent to the model with each question. */
export const HISTORY_MESSAGES = 20;

/** Most model steps per answer: a report tool call, then the answer. */
export const MAX_ANSWER_STEPS = 4;

/** Chunks retrieved for each question. */
export const SOURCES_PER_ANSWER = 8;

/** The message shown when the stream fails; details are only logged. */
const STREAM_ERROR_MESSAGE = 'The answer could not be completed. Please try again.';

/**
 * How long a claimed answer blocks another one. It covers the longest answer;
 * a claim left behind by a crash is released after it.
 */
export const ANSWER_CLAIM_MS = 5 * 60_000;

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
 * @param body - The question.
 * @returns The streamed response, or `not_found` (also a document outside the workspace), `conflict` (an answer is being generated, or no selected document is processed yet), `quota_exceeded`, or a `*_error`.
 */
export async function answerMessage(access: WorkspaceAccess, conversationId: string, body: SendMessageBody): Promise<ChatResult<Response>> {
	return await answer(access, conversationId, body);
}

/**
 * Answers the last message of a conversation when it is a question without
 * an answer: the first message, stored with the conversation, or a question
 * whose answer was never generated. The message is not stored again; the
 * response is the same stream as {@link answerMessage}.
 *
 * @param access - From `requireWorkspaceAccess(..., 'chat:write')`.
 * @param conversationId - The conversation.
 * @returns The streamed response, or `not_found`, `conflict` (an answer is being generated, no question is waiting, or none of its documents is processed yet), `quota_exceeded`, or a `*_error`.
 */
export async function answerPendingMessage(access: WorkspaceAccess, conversationId: string): Promise<ChatResult<Response>> {
	return await answer(access, conversationId, null);
}

/**
 * Claims the conversation, then streams the answer. A claim is held until the
 * answer is stored, so a reload while it streams does not answer the same
 * question twice; it is released when the answer cannot start.
 *
 * @param body - A new question to store (with its selection), or `null` to answer the last stored message.
 */
async function answer(access: WorkspaceAccess, conversationId: string, body: SendMessageBody | null): Promise<ChatResult<Response>> {
	const conversation = await findConversation(access, conversationId);
	if (!conversation.ok) return conversation;
	const claimed = await claimAnswer(conversationId);
	if (!claimed.ok) return claimed;
	const started = await startAnswer(access, conversationId, body);
	if (!started.ok) await releaseAnswer(conversationId);
	return started;
}

/** A question with the documents and the selections it is about. */
interface Question extends QuestionDocuments {
	readonly content: string;
	readonly selections: readonly MessageSelection[];
}

async function startAnswer(access: WorkspaceAccess, conversationId: string, body: SendMessageBody | null): Promise<ChatResult<Response>> {
	const loaded = body ? await newQuestion(access, body) : await pendingQuestion(access, conversationId);
	if (!loaded.ok) return loaded;
	const question = loaded.data;
	const asked = await questionMessage(question);
	if (!asked.ok) return asked;

	const quota = await checkQuota(access.userId, { kind: 'ai_request' });
	if (!quota.ok) return fromBilling(quota.error);

	const catalog = await selectModel('chat');
	if (!catalog.ok) return failure('ai_error', catalog.error.message, catalog.error);
	const model = languageModel(catalog.data);
	if (!model.ok) return failure('ai_error', model.error.message, model.error);

	// A pending question is already the last message of the history.
	const history = await loadHistory(conversationId);
	if (!history.ok) return history;

	const found = await searchWorkspace({
		documentIds: question.readyIds,
		query: selectionsQuery(question.content, question.selections),
		topK: SOURCES_PER_ANSWER,
		workspaceId: access.workspaceId,
	});
	if (!found.ok) return failure('ai_error', found.error.message, found.error);
	const recorded = await recordUsage({ cost: found.data.cost, feature: 'embedding', provider: found.data.provider, userId: access.userId, workspaceId: access.workspaceId });
	if (!recorded.ok) console.error('[chat] Could not record the query embedding usage.', recorded.error);

	if (body) {
		const stored = await attempt('Could not store the message.', () =>
			db.insert(messages).values({ content: question.content, conversationId, documentIds: [...question.documentIds], role: 'user', selections: [...question.selections] })
		);
		if (!stored.ok) return stored;
	}

	const sources = toSources(found.data.results);
	// The report tools are offered only to members who may write reports.
	const withReports = can(access.role, 'reports:write');
	const system = chatSystem(found.data.results);
	const result = streamText({
		// A pending question is the history's last message; it is replaced by its full version, with its images.
		messages: [...(body ? history.data : history.data.slice(0, -1)), asked.data.message],
		model: model.data,
		onAbort: () => releaseAnswer(conversationId),
		onEnd: async ({ steps, totalUsage }) => {
			try {
				await saveAnswer(conversationId, stepsToParts(steps.map(step => step.content)), sources);
				await recordModelUsage(access, catalog.data, totalUsage, 'chat');
			} finally {
				await releaseAnswer(conversationId);
			}
		},
		onError: async ({ error }) => {
			console.error('[chat] The answer failed.', error);
			await releaseAnswer(conversationId);
		},
		stopWhen: isStepCount(MAX_ANSWER_STEPS),
		system: withReports ? `${system}\n\n${REPORT_TOOLS_RULES}` : system,
		...(withReports ? { tools: reportTools(access, conversationId, question.documentIds) } : {}),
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

/**
 * The question as the model receives it: its text with the selections, and
 * the selected images attached in order by short-lived URLs. Earlier turns of
 * the history keep only the text, so images are not sent again.
 */
async function questionMessage(question: Question): Promise<ChatResult<{ readonly message: ModelMessage }>> {
	const text = withSelections(question.content, question.selections);
	const keys = question.selections.flatMap(selection => (selection.kind === 'image' ? [selection.key] : []));
	if (keys.length === 0) return success({ message: { content: text, role: 'user' } });
	const urls = await Promise.all(keys.map(selectionImageUrl));
	const images: { readonly image: URL; readonly type: 'image' }[] = [];
	for (const url of urls) {
		if (!url.ok) return url;
		images.push({ image: url.data, type: 'image' });
	}
	return success({ message: { content: [{ text, type: 'text' }, ...images], role: 'user' } });
}

/** A new question, with its documents and selections checked against the workspace. */
async function newQuestion(access: WorkspaceAccess, body: SendMessageBody): Promise<ChatResult<Question>> {
	const documents = await questionDocuments(access, body.documentIds);
	if (!documents.ok) return documents;
	const selections = await resolveSelections(access, body.selections);
	return selections.ok ? success({ content: body.content, ...documents.data, selections: selections.data }) : selections;
}

/** The last message of the conversation when it is a question without an answer, with its documents checked again; `conflict` otherwise. */
async function pendingQuestion(access: WorkspaceAccess, conversationId: string): Promise<ChatResult<Question>> {
	const rows = await attempt('Could not load the last message.', () =>
		db
			.select({ content: messages.content, documentIds: messages.documentIds, role: messages.role, selections: messages.selections })
			.from(messages)
			.where(eq(messages.conversationId, conversationId))
			.orderBy(desc(messages.createdAt), desc(messages.id))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [last] = rows.data;
	// A question stored before questions had documents has none to search.
	if (last?.role !== 'user' || !last.documentIds?.length) return failure('conflict', 'No message is waiting for an answer.');
	const documents = await questionDocuments(access, last.documentIds);
	return documents.ok ? success({ content: last.content, ...documents.data, selections: last.selections }) : documents;
}

/**
 * Marks the conversation as answering, unless another answer holds it (and
 * started less than {@link ANSWER_CLAIM_MS} ago). Its `updatedAt` is kept, so
 * the claim does not move the conversation in the list.
 */
async function claimAnswer(conversationId: string): Promise<ChatResult<null>> {
	const now = new Date();
	const stale = new Date(now.getTime() - ANSWER_CLAIM_MS);
	const claimed = await attempt('Could not claim the answer.', () =>
		db
			.update(conversations)
			.set({ answeringSince: now, updatedAt: sql`${conversations.updatedAt}` })
			.where(and(eq(conversations.id, conversationId), or(isNull(conversations.answeringSince), lt(conversations.answeringSince, stale))))
			.returning({ id: conversations.id })
	);
	if (!claimed.ok) return claimed;
	return claimed.data.length > 0 ? success(null) : failure('conflict', 'An answer is already being generated.');
}

/** Releases the claim of {@link claimAnswer}, keeping `updatedAt`; failures are logged (the claim expires on its own). */
async function releaseAnswer(conversationId: string): Promise<void> {
	const released = await attempt('Could not release the answer.', () =>
		db
			.update(conversations)
			.set({ answeringSince: null, updatedAt: sql`${conversations.updatedAt}` })
			.where(eq(conversations.id, conversationId))
	);
	if (!released.ok) console.error('[chat] Could not release the answer.', released.error);
}

/** The last {@link HISTORY_MESSAGES} messages, oldest first, as model messages with earlier tool calls and results. */
async function loadHistory(conversationId: string): Promise<ChatResult<readonly ModelMessage[]>> {
	const rows = await attempt('Could not load the history.', () =>
		db
			.select({ content: messages.content, parts: messages.parts, role: messages.role, selections: messages.selections })
			.from(messages)
			.where(eq(messages.conversationId, conversationId))
			.orderBy(desc(messages.createdAt), desc(messages.id))
			.limit(HISTORY_MESSAGES)
	);
	if (!rows.ok) return rows;
	// Earlier questions keep the text they were about.
	return success(toModelMessages([...rows.data].reverse().map(row => ({ ...row, content: withSelections(row.content, row.selections) }))));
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
