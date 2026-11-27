/**
 * Loads one document of a workspace, the first step of every function that
 * acts on a document.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { type documentStatus, documents } from '@paperly/database/schema';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { attempt, type DocumentResult, failure, success } from '../errors';

/** Where a document is in the upload and processing pipeline. */
export type DocumentStatus = (typeof documentStatus.enumValues)[number];

/** The columns of a document the package functions need. */
export interface DocumentRow {
	readonly createdAt: Date;
	readonly id: string;
	readonly name: string;
	readonly sizeBytes: number;
	readonly status: DocumentStatus;
	readonly storageKey: string;
	/** Pages (or units) of the file, once the processing has read them; `null` before. */
	readonly unitCount: number | null;
}

const documentIdSchema = z.uuid();

/**
 * Whether a string is a valid document id. Malformed ids are answered like
 * missing documents (`not_found`) instead of reaching the database.
 *
 * @param documentId - The id from the request.
 */
export function isDocumentId(documentId: string): boolean {
	return documentIdSchema.safeParse(documentId).success;
}

/**
 * Loads a document of the workspace.
 *
 * @param access - From `requireWorkspaceAccess`.
 * @param documentId - The id from the request.
 * @returns The document, `not_found`, or a `database_error`.
 */
export async function findDocument(access: WorkspaceAccess, documentId: string): Promise<DocumentResult<DocumentRow>> {
	if (!isDocumentId(documentId)) return failure('not_found', 'Document not found.');
	const rows = await attempt('database_error', 'Could not load the document.', () =>
		db
			.select({
				createdAt: documents.createdAt,
				id: documents.id,
				name: documents.name,
				sizeBytes: documents.sizeBytes,
				status: documents.status,
				storageKey: documents.storageKey,
				unitCount: documents.unitCount,
			})
			.from(documents)
			.where(and(eq(documents.id, documentId), eq(documents.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [document] = rows.data;
	return document ? success(document) : failure('not_found', 'Document not found.');
}
