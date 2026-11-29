/**
 * The documents a question is about (the open tabs when it was sent),
 * checked against the workspace before it is stored or answered.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { resolveDocumentScope } from '@paperly/documents';
import { type ChatResult, failure, fromDocuments, success } from '../errors';

/** The documents of a question. */
export interface QuestionDocuments {
	/** Every document it is about, stored with it, in tab order. */
	readonly documentIds: readonly string[];
	/** The documents searched: those already processed. */
	readonly readyIds: readonly string[];
}

/**
 * All the documents must be in the workspace (`not_found` otherwise) and at
 * least one processed, since only those are searched (`conflict` otherwise).
 *
 * @param access - From `requireWorkspaceAccess`.
 * @param documentIds - Parsed with `documentScopeSchema`, or stored with a question.
 */
export async function questionDocuments(access: WorkspaceAccess, documentIds: readonly string[]): Promise<ChatResult<QuestionDocuments>> {
	const scope = await resolveDocumentScope(access, documentIds);
	if (!scope.ok) return fromDocuments(scope.error);
	if (scope.data.readyIds.length === 0) return failure('conflict', 'The selected documents are still being processed.');
	return success(scope.data);
}
