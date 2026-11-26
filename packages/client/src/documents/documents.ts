/**
 * Queries and mutations of `/api/workspaces/[workspaceId]/documents`.
 *
 * @module
 */

import { infiniteQueryOptions, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { accountKeys } from '../account/me';
import { type Page, pageParams, pageSchema } from '../api/page';
import { requestApi, unwrap } from '../api/request';

/** Where a document is in the upload and processing pipeline. */
export const documentStatusSchema = z.enum(['uploading', 'processing', 'ready', 'failed']);

/** A document as the documents list sends it. */
export const documentSchema = z
	.object({
		contentType: z.string(),
		createdAt: z.coerce.date(),
		id: z.string(),
		name: z.string(),
		sizeBytes: z.number(),
		status: documentStatusSchema,
		/** Pages; `null` until the file has been read. */
		unitCount: z.number().nullable(),
	})
	.readonly();

/** A document of the workspace. */
export type DocumentSummary = z.infer<typeof documentSchema>;

/** A signed upload: PUT the file to `upload.url` with `upload.headers`, then confirm `documentId`. */
export const signedUploadSchema = z
	.object({
		documentId: z.string(),
		upload: z.object({ headers: z.record(z.string(), z.string()).readonly(), method: z.literal('PUT'), url: z.string() }).readonly(),
	})
	.readonly();

/** A signed document upload. */
export type SignedUpload = z.infer<typeof signedUploadSchema>;

const confirmedSchema = z.object({ id: z.string(), status: documentStatusSchema }).readonly();
const deletedSchema = z.object({ id: z.string() }).readonly();

/** A read-only Trigger.dev token for a document's processing run. */
export const progressTokenSchema = z.object({ tag: z.string(), token: z.string() }).readonly();

/** A document's progress token. */
export type ProgressToken = z.infer<typeof progressTokenSchema>;

const documentsPageSchema = pageSchema(documentSchema);

/** Query keys of the documents; invalidating `all` refetches every documents query. */
export const documentKeys = {
	all: ['documents'] as const,
	list: (workspaceId: string) => [...documentKeys.all, 'list', workspaceId] as const,
	progressToken: (workspaceId: string, documentId: string) => [...documentKeys.all, 'progress-token', workspaceId, documentId] as const,
};

function documentsPath(workspaceId: string): string {
	return `/api/workspaces/${encodeURIComponent(workspaceId)}/documents`;
}

function documentPath(workspaceId: string, documentId: string): string {
	return `${documentsPath(workspaceId)}/${encodeURIComponent(documentId)}`;
}

/** The page param of the first page: no cursor. Returned from a function so its type stays `string | null` for the later pages. */
function firstPage(): string | null {
	return null;
}

/** The documents of a workspace, newest first, one page at a time (`GET .../documents`); every page carries the `total`. */
export function documentsQuery(workspaceId: string) {
	return infiniteQueryOptions({
		getNextPageParam: (page: Page<DocumentSummary>) => page.nextCursor,
		initialPageParam: firstPage(),
		queryFn: async ({ pageParam, signal }) => unwrap(await requestApi(`${documentsPath(workspaceId)}${pageParams(pageParam)}`, documentsPageSchema, { signal })),
		queryKey: documentKeys.list(workspaceId),
	});
}

/**
 * Creates the document and signs its browser upload (`POST .../documents`).
 * Fails with `quota_exceeded` when the plan does not allow it.
 */
export async function signDocumentUpload(workspaceId: string, file: { readonly contentType: string; readonly name: string; readonly sizeBytes: number }) {
	return await requestApi(documentsPath(workspaceId), signedUploadSchema, { body: JSON.stringify(file), headers: { 'Content-Type': 'application/json' }, method: 'POST' });
}

/** Confirms that the file reached S3 and starts its processing (`POST .../documents/[documentId]/confirm`). */
export async function confirmDocumentUpload(workspaceId: string, documentId: string) {
	return await requestApi(`${documentPath(workspaceId, documentId)}/confirm`, confirmedSchema, { method: 'POST' });
}

/** Deletes a document (`DELETE .../documents/[documentId]`). */
export async function deleteDocument(workspaceId: string, documentId: string) {
	return await requestApi(documentPath(workspaceId, documentId), deletedSchema, { method: 'DELETE' });
}

/** Tokens last an hour; a fresh one is fetched well before. */
const PROGRESS_TOKEN_STALE_MS = 45 * 60 * 1000;

/** A token to follow a document's processing in realtime (`POST .../documents/[documentId]/progress-token`). */
export function progressTokenQuery(workspaceId: string, documentId: string) {
	return queryOptions({
		queryFn: async ({ signal }) => unwrap(await requestApi(`${documentPath(workspaceId, documentId)}/progress-token`, progressTokenSchema, { method: 'POST', signal })),
		queryKey: documentKeys.progressToken(workspaceId, documentId),
		staleTime: PROGRESS_TOKEN_STALE_MS,
	});
}

/** Deletes a document and refetches the documents and the account (the plan count) before it settles. */
export function useDeleteDocument(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (documentId: string) => unwrap(await deleteDocument(workspaceId, documentId)),
		onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: documentKeys.list(workspaceId) }), queryClient.invalidateQueries({ queryKey: accountKeys.all })]),
	});
}
