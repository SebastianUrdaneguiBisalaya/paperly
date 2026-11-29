/**
 * Splits the documents of a scope by what the workspace has. Pure, so it is
 * tested without a database.
 *
 * @module
 */

import { type DocumentResult, failure, success } from '../errors';
import type { DocumentStatus } from '../shared/find-document';

/** The checked documents of a scope. */
export interface DocumentScope {
	/** Every requested document, in the order given. */
	readonly documentIds: readonly string[];
	/** The documents already processed, the only ones that can be searched, in the order given. */
	readonly readyIds: readonly string[];
}

/** A requested document found in the workspace. */
export interface ScopedDocument {
	readonly id: string;
	readonly status: DocumentStatus;
}

/**
 * Any missing document makes the scope `not_found`, so a document of another
 * workspace is not told apart from one that does not exist.
 *
 * @param requested - The ids from the request, without repeats.
 * @param found - The requested documents found in the workspace.
 */
export function toScope(requested: readonly string[], found: readonly ScopedDocument[]): DocumentResult<DocumentScope> {
	const statusById = new Map(found.map(document => [document.id, document.status]));
	if (requested.some(id => !statusById.has(id))) return failure('not_found', 'Document not found.');
	return success({ documentIds: requested, readyIds: requested.filter(id => statusById.get(id) === 'ready') });
}
