/**
 * The documents a question or a report is about, checked against the
 * workspace: every one must belong to it, and only the processed ones can be
 * searched.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { documents } from '@paperly/database/schema';
import { and, eq, inArray } from 'drizzle-orm';
import { attempt, type DocumentResult } from '../errors';
import { type DocumentScope, toScope } from './to-scope';

/**
 * Checks the documents of a question or a report against the workspace.
 *
 * @param access - From `requireWorkspaceAccess`.
 * @param documentIds - Parsed with `documentScopeSchema`.
 * @returns The scope, `not_found` when a document is not in the workspace, or a `database_error`.
 */
export async function resolveDocumentScope(access: WorkspaceAccess, documentIds: readonly string[]): Promise<DocumentResult<DocumentScope>> {
	const rows = await attempt('database_error', 'Could not load the selected documents.', () =>
		db
			.select({ id: documents.id, status: documents.status })
			.from(documents)
			.where(and(eq(documents.workspaceId, access.workspaceId), inArray(documents.id, [...documentIds])))
	);
	return rows.ok ? toScope(documentIds, rows.data) : rows;
}
