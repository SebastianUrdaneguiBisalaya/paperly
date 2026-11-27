'use client';

/**
 * The document upload queue of the browser: each file is signed
 * (`POST .../documents`), PUT straight to S3 with `@upflowi/core` over XHR
 * (concurrency, retries, progress, cancel) and confirmed, which starts its
 * processing. The queue lives in a store shared by every component (sidebar,
 * documents panel), so an upload keeps going while the user moves around.
 *
 * @module
 */

import { type QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createUploader, type Upload, type Uploader, type UploadTransport } from '@upflowi/core';
import { createXhrTransport } from '@upflowi/transport-xhr';
import { useCallback } from 'react';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { accountKeys, meQuery } from '../account/me';
import { unwrap } from '../api/request';
import { confirmDocumentUpload, type DocumentSummary, deleteDocument, documentKeys, documentsQuery, retryDocument, signDocumentUpload } from './documents';
import { checkFiles, type FileRejection, type UploadLimits } from './files';

/** Where an upload is: sending the file, processing it, finished, or failed. */
export type UploadState = 'uploading' | 'processing' | 'done' | 'error';

/** Why an upload failed. */
export type UploadFailure = 'quota_exceeded' | 'upload_failed' | 'processing_failed';

/** One file of the queue. */
export interface DocumentUploadItem {
	/** The document, once the upload is signed; `null` before. */
	readonly documentId: string | null;
	/** Set when `state` is `error`. */
	readonly failure: UploadFailure | null;
	/** A local id of the queue entry. */
	readonly id: string;
	readonly name: string;
	/** Bytes sent, from 0 to 100. */
	readonly percent: number;
	/** The processing run to follow after a retry; `null` for the first one. */
	readonly runId: string | null;
	readonly size: number;
	readonly state: UploadState;
	readonly workspaceId: string;
}

/** Files transferred at once. */
const CONCURRENCY = 3;

/** Attempts per file, including the first one; 5xx, 429 and network errors are retried. */
const MAX_ATTEMPTS = 3;

/** A picked file that was not uploaded, with why. */
export interface RejectedFile {
	readonly name: string;
	readonly reason: FileRejection;
}

interface UploadsStore {
	readonly items: readonly DocumentUploadItem[];
	/** The files left out of the last pick, by workspace. */
	readonly rejections: Readonly<Record<string, readonly RejectedFile[]>>;
}

const useUploadsStore = create<UploadsStore>(() => ({ items: [], rejections: {} }));

/** The transfers in progress, to cancel them. */
const transfers = new Map<string, Upload>();

let uploader: Uploader | undefined;
let transport: UploadTransport | undefined;

/** The uploader and its XHR transport, created on the first upload (XHR exists only in the browser). */
function getUploader(): { readonly transport: UploadTransport; readonly uploader: Uploader } {
	transport ??= createXhrTransport();
	if (!uploader) {
		uploader = createUploader({ concurrency: CONCURRENCY, retry: { maxAttempts: MAX_ATTEMPTS } });
		uploader.start();
	}
	return { transport, uploader };
}

/**
 * A transport that adds `headers` to every request. `@upflowi/core` sends a
 * single-request upload without headers, and the presigned PUT signs its
 * `Content-Type`.
 */
export function withHeaders(base: UploadTransport, headers: Readonly<Record<string, string>>): UploadTransport {
	return { send: request => base.send({ ...request, headers: { ...request.headers, ...headers } }) };
}

function update(id: string, changes: Partial<Omit<DocumentUploadItem, 'id'>>): void {
	useUploadsStore.setState(state => ({ items: state.items.map(item => (item.id === id ? { ...item, ...changes } : item)) }));
}

function find(id: string): DocumentUploadItem | undefined {
	return useUploadsStore.getState().items.find(item => item.id === id);
}

function refetchDocuments(queryClient: QueryClient, workspaceId: string): Promise<void> {
	return queryClient.invalidateQueries({ queryKey: documentKeys.lists(workspaceId) });
}

/** Deletes the document of an upload that will not finish, so it does not wait in `uploading` until it expires. */
async function discard(queryClient: QueryClient, workspaceId: string, documentId: string): Promise<void> {
	await deleteDocument(workspaceId, documentId);
	await refetchDocuments(queryClient, workspaceId);
}

async function uploadOne(queryClient: QueryClient, workspaceId: string, file: File): Promise<void> {
	const id = crypto.randomUUID();
	const item: DocumentUploadItem = { documentId: null, failure: null, id, name: file.name, percent: 0, runId: null, size: file.size, state: 'uploading', workspaceId };
	useUploadsStore.setState(state => ({ items: [...state.items, item] }));

	const signed = await signDocumentUpload(workspaceId, { contentType: file.type, name: file.name, sizeBytes: file.size });
	if (!signed.ok) {
		update(id, { failure: signed.error.code === 'quota_exceeded' ? 'quota_exceeded' : 'upload_failed', state: 'error' });
		return;
	}
	const { documentId, upload } = signed.data;
	// Removed while it was being signed.
	if (!find(id)) {
		await discard(queryClient, workspaceId, documentId);
		return;
	}
	update(id, { documentId });

	const { transport: base, uploader: queue } = getUploader();
	const transfer = queue.add({ options: { transport: withHeaders(base, upload.headers), url: upload.url }, source: { fileId: id, read: async () => file, size: file.size } });
	transfers.set(id, transfer);
	transfer.on('progress', progress => update(id, { percent: Math.round(progress.percent) }));
	transfer.on('failed', () => {
		transfers.delete(id);
		update(id, { failure: 'upload_failed', state: 'error' });
		void discard(queryClient, workspaceId, documentId);
	});
	transfer.on('completed', async () => {
		transfers.delete(id);
		const confirmed = await confirmDocumentUpload(workspaceId, documentId);
		if (!confirmed.ok) {
			update(id, { failure: 'upload_failed', state: 'error' });
			void discard(queryClient, workspaceId, documentId);
			return;
		}
		update(id, { percent: 100, state: 'processing' });
		await Promise.all([refetchDocuments(queryClient, workspaceId), queryClient.invalidateQueries({ queryKey: accountKeys.all })]);
	});
}

/** The uploads of a workspace, in the order they were added. */
export function useDocumentUploads(workspaceId: string): readonly DocumentUploadItem[] {
	return useUploadsStore(useShallow(state => state.items.filter(item => item.workspaceId === workspaceId)));
}

/** Returns a function that uploads files to the workspace; check them first with `checkFiles`. */
export function useUploadDocuments(workspaceId: string): (files: readonly File[]) => void {
	const queryClient = useQueryClient();
	return useCallback(
		(files: readonly File[]) => {
			for (const file of files) void uploadOne(queryClient, workspaceId, file);
		},
		[queryClient, workspaceId]
	);
}

/** Returns a function that removes an upload from the queue, cancelling its transfer and deleting its unfinished document. */
export function useRemoveUpload(): (id: string) => void {
	const queryClient = useQueryClient();
	return useCallback(
		(id: string) => {
			const item = find(id);
			if (!item) return;
			transfers.get(id)?.cancel();
			transfers.delete(id);
			useUploadsStore.setState(state => ({ items: state.items.filter(entry => entry.id !== id) }));
			if (item.state === 'uploading' && item.documentId !== null) void discard(queryClient, item.workspaceId, item.documentId);
		},
		[queryClient]
	);
}

/**
 * Retries a failed document. Its processing joins the queue like an upload
 * that was just confirmed, so the documents panel follows the new run and the
 * list refetches when it ends.
 */
export function useRetryDocument(workspaceId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (document: DocumentSummary) => ({ document, retried: unwrap(await retryDocument(workspaceId, document.id)) }),
		onSuccess: async ({ document, retried }) => {
			const item: DocumentUploadItem = {
				documentId: document.id,
				failure: null,
				id: crypto.randomUUID(),
				name: document.name,
				percent: 100,
				runId: retried.runId,
				size: document.sizeBytes,
				state: 'processing',
				workspaceId,
			};
			useUploadsStore.setState(state => ({ items: [...state.items.filter(entry => entry.documentId !== document.id), item] }));
			await refetchDocuments(queryClient, workspaceId);
		},
	});
}

/** Marks a processing upload as finished, from its processing run. */
export function finishUpload(id: string, ready: boolean): void {
	update(id, ready ? { state: 'done' } : { failure: 'processing_failed', state: 'error' });
}

/** The files left out of the last pick of the workspace; empty when there are none or they were dismissed. */
export function useFileRejections(workspaceId: string): readonly RejectedFile[] {
	return useUploadsStore(state => state.rejections[workspaceId] ?? NO_REJECTIONS);
}

const NO_REJECTIONS: readonly RejectedFile[] = [];

/** Clears the rejected files of the workspace. */
export function dismissRejections(workspaceId: string): void {
	useUploadsStore.setState(state => ({ rejections: { ...state.rejections, [workspaceId]: NO_REJECTIONS } }));
}

/**
 * Adds picked files to the workspace: checks them against the plan (type,
 * size per file, documents left counting the uploads in progress), uploads
 * the accepted ones and keeps the rejected ones for `useFileRejections`.
 * Until the plan is loaded, every file goes to the server, which checks it.
 *
 * @param workspaceId - The workspace.
 * @returns `add`, and the plan `limits` (`null` until the plan is loaded).
 */
export function useAddDocuments(workspaceId: string): { readonly add: (files: readonly File[]) => void; readonly limits: UploadLimits | null } {
	const upload = useUploadDocuments(workspaceId);
	const { data: me } = useQuery(meQuery());
	const { data: documents } = useInfiniteQuery(documentsQuery(workspaceId));
	const inFlight = useUploadsStore(state => state.items.filter(item => item.workspaceId === workspaceId && item.state === 'uploading').length);
	const total = documents?.pages[0]?.total;
	const limits = me && total !== undefined ? { documentCount: total + inFlight, maxBytesPerFile: me.plan.maxBytesPerFile, maxDocuments: me.plan.maxDocuments } : null;

	const add = useCallback(
		(files: readonly File[]) => {
			if (!limits) {
				upload(files);
				return;
			}
			const { accepted, rejected } = checkFiles(files, limits);
			useUploadsStore.setState(state => ({ rejections: { ...state.rejections, [workspaceId]: rejected.map(({ file, reason }) => ({ name: file.name, reason })) } }));
			upload(accepted);
		},
		[limits, upload, workspaceId]
	);
	return { add, limits };
}
