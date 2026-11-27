'use client';

/**
 * The data side of the report editor: committing its changes as versions, in
 * order and on top of the last saved one, and its AI adapter, which asks
 * `revise-report` for a change and streams its operations into the editor.
 *
 * @module
 */

import type { AiAdapter, JsonValue, Operation } from '@paperly/report-blocks';
import { useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '@trigger.dev/core/v3';
import { useCallback, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import type { ClientError } from '../api/errors';
import { requestApi, unwrap } from '../api/request';
import { refetchReport, reportPath } from './reports';
import { commitVersion } from './versions';

/** Where the editor's changes are. */
export type SaveStatus = 'saved' | 'saving' | 'failed' | 'conflict';

/** The commits of an editor, from {@link useVersionCommits}. */
export interface VersionCommits {
	/**
	 * Adopts a version saved outside the commits (an accepted AI change):
	 * `apply` must apply that change in the editor and emit it synchronously
	 * (`flushChanges()`); the batch it emits is not committed again.
	 */
	readonly adopt: (version: number, apply: () => void) => void;
	/** The version the next commit is made on. */
	readonly baseVersion: () => number;
	/** Commits a batch of the editor's operations (its `onChange`). */
	readonly commit: (operations: readonly Operation[]) => void;
	/** Resolves when every commit sent so far has settled. */
	readonly settled: () => Promise<void>;
	readonly status: SaveStatus;
}

/**
 * Commits the editor's batches one after the other, each on top of the
 * version the previous one created. A batch that fails is sent again with the
 * next one. A `conflict` (another tab or a restore saved a newer version)
 * stops committing until the editor is reloaded.
 *
 * @param initialVersion - The version the editor was loaded with.
 */
export function useVersionCommits(workspaceId: string, reportId: string, initialVersion: number): VersionCommits {
	const queryClient = useQueryClient();
	const [status, setStatus] = useState<SaveStatus>('saved');
	const base = useRef(initialVersion);
	const queue = useRef(Promise.resolve());
	const unsaved = useRef<readonly Operation[]>([]);
	const adopting = useRef(false);
	const conflicted = useRef(false);

	const commit = useCallback(
		(operations: readonly Operation[]) => {
			if (adopting.current || operations.length === 0 || conflicted.current) return;
			unsaved.current = [...unsaved.current, ...operations];
			setStatus('saving');
			queue.current = queue.current.then(async () => {
				const batch = unsaved.current;
				if (batch.length === 0 || conflicted.current) return;
				const result = await commitVersion(workspaceId, reportId, { baseVersion: base.current, operations: batch });
				if (!result.ok) {
					conflicted.current = result.error.code === 'conflict';
					setStatus(conflicted.current ? 'conflict' : 'failed');
					return;
				}
				base.current = result.data.version;
				unsaved.current = unsaved.current.slice(batch.length);
				if (unsaved.current.length === 0) setStatus('saved');
				void refetchReport(queryClient, workspaceId, reportId);
			});
		},
		[queryClient, reportId, workspaceId]
	);

	const adopt = useCallback((version: number, apply: () => void) => {
		base.current = version;
		adopting.current = true;
		try {
			apply();
		} finally {
			adopting.current = false;
		}
	}, []);
	const baseVersion = useCallback(() => base.current, []);
	const settled = useCallback(() => queue.current, []);

	return useMemo(() => ({ adopt, baseVersion, commit, settled, status }), [adopt, baseVersion, commit, settled, status]);
}

/** A started revision: its id, and the run and token to read its stream. */
const startedRevisionSchema = z.object({ revisionId: z.string(), runId: z.string(), token: z.string() }).readonly();

/** Matches `revisionStream` of `@paperly/trigger/contracts`, which is not client-safe. */
const REVISION_STREAM_ID = 'report-revision';

/** The Trigger.dev API the realtime streams are read from. */
const TRIGGER_API_URL = 'https://api.trigger.dev';

/** What the AI adapter needs from the editor. */
export interface RevisionAdapterOptions {
	/** Called when the revision could not be requested (e.g. `conflict`, `quota_exceeded`). */
	readonly onError: (error: ClientError) => void;
	/** Called with the revision once it is requested, to accept or reject it later. */
	readonly onStarted: (revisionId: string) => void;
	/** Saves the pending edits and resolves with the version the AI should change. */
	readonly prepare: () => Promise<number>;
}

/**
 * The editor's AI adapter: requests a revision of the selected blocks
 * (`POST .../revisions`) and yields the operations `revise-report` streams.
 * The editor validates every event; the change is saved only on accept.
 */
export function revisionAdapter(workspaceId: string, reportId: string, options: RevisionAdapterOptions): AiAdapter {
	return async function* ({ instruction, selection, signal }) {
		const baseVersion = await options.prepare();
		const started = await requestApi(`${reportPath(workspaceId, reportId)}/revisions`, startedRevisionSchema, {
			body: JSON.stringify({ baseVersion, instruction, selection: selection?.blockIds ?? [] }),
			headers: { 'Content-Type': 'application/json' },
			method: 'POST',
		});
		if (!started.ok) options.onError(started.error);
		const { revisionId, runId, token } = unwrap(started);
		options.onStarted(revisionId);

		const controller = new AbortController();
		const abort = () => controller.abort();
		signal.addEventListener('abort', abort);
		try {
			const events = await new ApiClient(TRIGGER_API_URL, token).fetchStream<JsonValue>(runId, REVISION_STREAM_ID, { signal: controller.signal });
			for await (const event of events) yield event;
		} finally {
			signal.removeEventListener('abort', abort);
		}
	};
}
