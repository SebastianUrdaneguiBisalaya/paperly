/**
 * Following a document's processing in realtime: its `ingest-document` run is
 * tagged, and a read-only Trigger.dev token is scoped to that tag.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { auth as triggerAuth } from '@trigger.dev/sdk';
import { attempt, type DocumentResult, success } from '../errors';
import { findDocument } from '../shared/find-document';

/** A Trigger.dev token that reads the processing runs of one document. */
export interface DocumentProgressToken {
	/** The tag of the document's `ingest-document` run, e.g. for `useRealtimeRunsWithTag`. Its metadata `stage` tracks the whole pipeline. */
	readonly tag: string;
	readonly token: string;
}

/** How long a progress token can be used. */
const PROGRESS_TOKEN_TTL = '1h';

/**
 * The tag of a document's `ingest-document` run.
 *
 * @param documentId - The document.
 */
export function documentRunTag(documentId: string): string {
	return `document:${documentId}`;
}

/**
 * Creates a read-only Trigger.dev token for the document's processing runs.
 *
 * @param access - From `requireWorkspaceAccess(..., 'documents:read')`.
 * @param documentId - The document.
 * @returns The token and tag, `not_found`, or a `database_error` / `task_error`.
 */
export async function createDocumentProgressToken(access: WorkspaceAccess, documentId: string): Promise<DocumentResult<DocumentProgressToken>> {
	const document = await findDocument(access, documentId);
	if (!document.ok) return document;

	const tag = documentRunTag(document.data.id);
	const token = await attempt('task_error', 'Could not create the progress token.', () => triggerAuth.createPublicToken({ expirationTime: PROGRESS_TOKEN_TTL, scopes: { read: { tags: [tag] } } }));
	if (!token.ok) return token;
	return success({ tag, token: token.data });
}
