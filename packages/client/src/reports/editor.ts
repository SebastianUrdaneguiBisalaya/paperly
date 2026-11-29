'use client';

/**
 * The data side of the report editor: saving its changes as versions when the
 * user saves, on top of the last saved one, and its AI adapter, which asks
 * `revise-report` for a change and streams its operations into the editor.
 *
 * @module
 */

import { type AiAdapter, type JsonValue, type Operation, type ReportDocument, reportChanged } from '@paperly/report-blocks';
import { useQueryClient } from '@tanstack/react-query';
import { ApiClient } from '@trigger.dev/core/v3';
import { useCallback, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import type { ClientError } from '../api/errors';
import { requestApi, unwrap } from '../api/request';
import { refetchReport, reportPath } from './reports';
import { commitVersion } from './versions';

/** Where the editor's changes are: all saved, some not saved yet, being saved, or not saved because of an error. */
export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'failed' | 'conflict';

/** The versions of an editor, from {@link useVersionCommits}. */
export interface VersionCommits {
	/**
	 * Adopts a version saved outside the editor (an accepted AI change):
	 * `apply` must apply that change in the editor and emit it synchronously
	 * (`flushChanges()`); the batch it emits is not kept as unsaved.
	 */
	readonly adopt: (version: number, apply: () => void) => void;
	/** The version the next save is made on. */
	readonly baseVersion: () => number;
	/** Whether there are changes to save (unsaved, or a save that failed). */
	readonly dirty: boolean;
	/**
	 * Keeps a batch of the editor's operations (its `onChange`) until they are
	 * saved. When `document` matches the last saved version again (edits that
	 * undo each other), nothing is left to save.
	 */
	readonly record: (operations: readonly Operation[], document: ReportDocument) => void;
	/**
	 * Saves the kept operations as one new version, after any save in
	 * progress. Resolves `true` once nothing is left to save.
	 */
	readonly save: () => Promise<boolean>;
	readonly status: SaveStatus;
}

/**
 * Keeps the editor's changes until the user saves them, then saves them as
 * one new version on top of the last saved one. Saves run one after the
 * other. A `conflict` (another tab or a restore saved a newer version) stops
 * saving until the editor is reloaded.
 *
 * @param initialVersion - The version the editor was loaded with.
 * @param initialDocument - Its content, the last saved document until the next save.
 */
export function useVersionCommits(workspaceId: string, reportId: string, initialVersion: number, initialDocument: ReportDocument): VersionCommits {
	const queryClient = useQueryClient();
	const [status, setStatus] = useState<SaveStatus>('saved');
	const base = useRef(initialVersion);
	const queue = useRef(Promise.resolve());
	const unsaved = useRef<readonly Operation[]>([]);
	const adopting = useRef(false);
	const conflicted = useRef(false);
	/** The document of the last saved version, and the editor's latest one. */
	const saved = useRef(initialDocument);
	const latest = useRef(initialDocument);
	const inFlight = useRef(false);

	const record = useCallback((operations: readonly Operation[], document: ReportDocument) => {
		latest.current = document;
		if (adopting.current) {
			// An adopted version is already saved.
			saved.current = document;
			return;
		}
		if (operations.length === 0 || conflicted.current) return;
		unsaved.current = [...unsaved.current, ...operations];
		// While a save is sent, the saved version is about to change, so the edits are kept as they are.
		const changed = inFlight.current || reportChanged(saved.current, document);
		// Back to the saved version: the kept operations add up to nothing.
		if (!changed) unsaved.current = [];
		// A save in progress sets the status when it ends, seeing these operations.
		setStatus(current => (current === 'saving' ? current : changed ? 'unsaved' : 'saved'));
	}, []);

	const save = useCallback(async () => {
		queue.current = queue.current.then(async () => {
			const batch = unsaved.current;
			const document = latest.current;
			if (batch.length === 0 || conflicted.current) return;
			setStatus('saving');
			inFlight.current = true;
			const result = await commitVersion(workspaceId, reportId, { baseVersion: base.current, operations: batch });
			inFlight.current = false;
			if (!result.ok) {
				conflicted.current = result.error.code === 'conflict';
				setStatus(conflicted.current ? 'conflict' : 'failed');
				return;
			}
			base.current = result.data.version;
			// Saved up to this batch, whose result is the document when it was sent.
			if (unsaved.current.length === batch.length) saved.current = document;
			unsaved.current = unsaved.current.slice(batch.length);
			setStatus(unsaved.current.length === 0 ? 'saved' : 'unsaved');
			void refetchReport(queryClient, workspaceId, reportId);
		});
		await queue.current;
		return unsaved.current.length === 0 && !conflicted.current;
	}, [queryClient, reportId, workspaceId]);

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
	const dirty = status === 'unsaved' || status === 'failed';

	return useMemo(() => ({ adopt, baseVersion, dirty, record, save, status }), [adopt, baseVersion, dirty, record, save, status]);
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
