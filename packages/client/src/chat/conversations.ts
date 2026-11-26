/**
 * Queries and mutations of the conversations of a workspace and of the chat
 * models.
 *
 * @module
 */

import { infiniteQueryOptions, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { type Page, pageParams, pageSchema } from '../api/page';
import { requestApi, unwrap } from '../api/request';

/** A conversation as the API sends it. */
const conversationFields = {
	createdAt: z.coerce.date(),
	id: z.string(),
	/** `null` until one is set. */
	title: z.string().nullable(),
	/** When the last message was added. */
	updatedAt: z.coerce.date(),
};

/** A conversation of the workspace. */
export const conversationSchema = z.object(conversationFields).readonly();

/** A conversation of the workspace. */
export type ConversationSummary = z.infer<typeof conversationSchema>;

/** A chunk an answer cites, numbered as `[position]` in its text. */
export const messageCitationSchema = z
	.object({
		blockIds: z.array(z.string()).readonly(),
		chunkId: z.string(),
		documentId: z.string(),
		documentName: z.string(),
		page: z.number(),
		position: z.number(),
	})
	.readonly();

/** One stored part of an answer: text, or a tool call with its result. */
export const storedPartSchema = z.discriminatedUnion('type', [
	z.object({ text: z.string(), type: z.literal('text') }).readonly(),
	z.object({ error: z.string().nullable(), input: z.json(), output: z.json(), toolCallId: z.string(), toolName: z.string(), type: z.literal('tool') }).readonly(),
]);

/** A stored message. */
export const chatMessageSchema = z
	.object({
		citations: z.array(messageCitationSchema).readonly(),
		content: z.string(),
		createdAt: z.coerce.date(),
		id: z.string(),
		parts: z.array(storedPartSchema).readonly(),
		role: z.enum(['user', 'assistant']),
	})
	.readonly();

/** A stored message. */
export type ChatMessage = z.infer<typeof chatMessageSchema>;

/** A conversation with one page of its messages (oldest first within the page). */
export const conversationPageSchema = z.object({ ...conversationFields, messages: pageSchema(chatMessageSchema) }).readonly();

/** A conversation with one page of its messages. */
export type ConversationPage = z.infer<typeof conversationPageSchema>;

/** A chat model offered in the composer. */
export const chatModelSchema = z.object({ id: z.string(), isDefault: z.boolean(), provider: z.string() }).readonly();

/** A chat model offered in the composer. */
export type ChatModel = z.infer<typeof chatModelSchema>;

const conversationsPageSchema = pageSchema(conversationSchema);
const deletedSchema = z.object({ id: z.string() }).readonly();

/** Query keys of the conversations; invalidating `lists` refetches every list of the workspace. */
export const conversationKeys = {
	all: ['conversations'] as const,
	lists: (workspaceId: string) => [...conversationKeys.all, 'list', workspaceId] as const,
	list: (workspaceId: string, q: string) => [...conversationKeys.lists(workspaceId), q] as const,
	detail: (workspaceId: string, conversationId: string) => [...conversationKeys.all, 'detail', workspaceId, conversationId] as const,
	models: () => ['models'] as const,
};

/** The API path of a workspace's conversations. */
export function conversationsPath(workspaceId: string): string {
	return `/api/workspaces/${encodeURIComponent(workspaceId)}/conversations`;
}

/** The API path of a conversation. */
export function conversationPath(workspaceId: string, conversationId: string): string {
	return `${conversationsPath(workspaceId)}/${encodeURIComponent(conversationId)}`;
}

/** The page param of the first page: no cursor. Returned from a function so its type stays `string | null`. */
function firstPage(): string | null {
	return null;
}

/**
 * The conversations of a workspace, most recently active first, one page at
 * a time (`GET .../conversations`).
 *
 * @param q - Filters by title, case-insensitive; empty for every conversation.
 */
export function conversationsQuery(workspaceId: string, q = '') {
	return infiniteQueryOptions({
		getNextPageParam: (page: Page<ConversationSummary>) => page.nextCursor,
		initialPageParam: firstPage(),
		queryFn: async ({ pageParam, signal }) => unwrap(await requestApi(`${conversationsPath(workspaceId)}${pageParams(pageParam, q ? { q } : {})}`, conversationsPageSchema, { signal })),
		queryKey: conversationKeys.list(workspaceId, q),
	});
}

/**
 * A conversation with its messages, the latest page first; each next page is
 * older (`GET .../conversations/[conversationId]?cursor=`).
 */
export function conversationQuery(workspaceId: string, conversationId: string) {
	return infiniteQueryOptions({
		getNextPageParam: (page: ConversationPage) => page.messages.nextCursor,
		initialPageParam: firstPage(),
		queryFn: async ({ pageParam, signal }) => unwrap(await requestApi(`${conversationPath(workspaceId, conversationId)}${pageParams(pageParam)}`, conversationPageSchema, { signal })),
		queryKey: conversationKeys.detail(workspaceId, conversationId),
	});
}

/** The active chat models, the default one first (`GET /api/models`). */
export function chatModelsQuery() {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi('/api/models', z.array(chatModelSchema).readonly(), { signal })),
		queryKey: conversationKeys.models(),
		staleTime: 60 * 60 * 1000,
	});
}

/** Creates a conversation (`POST .../conversations`) and refetches the conversations lists. */
export function useCreateConversation(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (title: string | null) =>
			unwrap(
				await requestApi(conversationsPath(workspaceId), conversationSchema, {
					body: JSON.stringify(title ? { title } : {}),
					headers: { 'Content-Type': 'application/json' },
					method: 'POST',
				})
			),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: conversationKeys.lists(workspaceId) }),
	});
}

/** Renames a conversation (`PATCH .../conversations/[conversationId]`) and refetches the lists and the conversation. */
export function useRenameConversation(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async ({ conversationId, title }: { readonly conversationId: string; readonly title: string }) =>
			unwrap(
				await requestApi(conversationPath(workspaceId, conversationId), conversationSchema, {
					body: JSON.stringify({ title }),
					headers: { 'Content-Type': 'application/json' },
					method: 'PATCH',
				})
			),
		onSuccess: (_, { conversationId }) =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: conversationKeys.lists(workspaceId) }),
				queryClient.invalidateQueries({ queryKey: conversationKeys.detail(workspaceId, conversationId) }),
			]),
	});
}

/** Deletes a conversation (`DELETE .../conversations/[conversationId]`), refetches the lists and drops its messages. */
export function useDeleteConversation(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (conversationId: string) => unwrap(await requestApi(conversationPath(workspaceId, conversationId), deletedSchema, { method: 'DELETE' })),
		onSuccess: async (_, conversationId) => {
			queryClient.removeQueries({ queryKey: conversationKeys.detail(workspaceId, conversationId) });
			await queryClient.invalidateQueries({ queryKey: conversationKeys.lists(workspaceId) });
		},
	});
}
