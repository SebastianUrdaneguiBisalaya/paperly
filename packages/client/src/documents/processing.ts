'use client';

/**
 * Follows a document's processing in realtime: its `ingest-document` run,
 * through a read-only Trigger.dev token scoped to the document's tag.
 *
 * @module
 */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRealtimeRunsWithTag } from '@trigger.dev/react-hooks';
import { useEffect } from 'react';
import { z } from 'zod';
import { documentKeys, progressTokenQuery } from './documents';
import { type DocumentUploadItem, finishUpload } from './uploads';

/** The stage `ingest-document` reports in its metadata. */
export const processingStageSchema = z.enum(['extracting', 'pages', 'indexing', 'ready']);

/** A stage of the processing. */
export type ProcessingStage = z.infer<typeof processingStageSchema>;

const processingMetadataSchema = z.object({ stage: processingStageSchema.optional() });

/** Where a document's processing is. */
export interface DocumentProcessing {
	/** `null` until the run reports one. */
	readonly stage: ProcessingStage | null;
	readonly status: 'processing' | 'ready' | 'failed';
}

/** The task that processes a document; other runs with its tag are ignored. */
const INGEST_TASK = 'ingest-document';

/** The fields of a realtime run used to pick the document's run. */
export interface TaggedRun {
	readonly id: string;
	readonly taskIdentifier: string;
}

/**
 * The run to follow among the runs with the document's tag: `runId` when
 * given (a retry, whose failed run has the same tag), otherwise the
 * `ingest-document` run.
 *
 * @param runs - The runs with the document's tag.
 * @param runId - The run to follow, if known.
 */
export function pickIngestRun<TRun extends TaggedRun>(runs: readonly TRun[], runId: string | null): TRun | undefined {
	if (runId !== null) return runs.find(run => run.id === runId);
	return runs.find(run => run.taskIdentifier === INGEST_TASK);
}

/**
 * Subscribes to a document's processing run.
 *
 * @param workspaceId - The workspace.
 * @param documentId - The document; `null` subscribes to nothing.
 * @param runId - The run to follow, e.g. after a retry; `null` for the document's `ingest-document` run.
 */
export function useDocumentProcessing(workspaceId: string, documentId: string | null, runId: string | null = null): DocumentProcessing {
	const token = useQuery({ ...progressTokenQuery(workspaceId, documentId ?? ''), enabled: documentId !== null });
	const { runs } = useRealtimeRunsWithTag(token.data?.tag ?? [], { accessToken: token.data?.token, enabled: token.data !== undefined, skipColumns: ['payload', 'output'] });
	const run = pickIngestRun(runs, runId);
	const metadata = processingMetadataSchema.safeParse(run?.metadata ?? {});
	return {
		stage: metadata.success ? (metadata.data.stage ?? null) : null,
		status: run?.isSuccess ? 'ready' : run?.isFailed ? 'failed' : 'processing',
	};
}

/**
 * Follows the processing of an upload once it is confirmed; when the run
 * ends, marks the upload as finished and refetches the documents.
 *
 * @param item - The upload.
 */
export function useUploadProcessing(item: DocumentUploadItem): DocumentProcessing {
	const queryClient = useQueryClient();
	const processing = useDocumentProcessing(item.workspaceId, item.state === 'processing' ? item.documentId : null, item.runId);
	const { id, state, workspaceId } = item;
	const { status } = processing;

	useEffect(() => {
		if (state !== 'processing' || status === 'processing') return;
		finishUpload(id, status === 'ready');
		void queryClient.invalidateQueries({ queryKey: documentKeys.lists(workspaceId) });
	}, [id, queryClient, state, status, workspaceId]);

	return processing;
}
