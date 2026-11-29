/**
 * Selections sent with a question: text the user selected in the document
 * viewer. The server checks the document belongs to the workspace and reads
 * its name; `selection-text` puts the text before the question for the model.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { db } from '@paperly/database';
import { documents, type MessageSelection } from '@paperly/database/schema';
import { and, eq } from 'drizzle-orm';
import { attempt, type ChatResult, failure, success } from '../errors';
import type { SelectionInput } from './schemas';
import { countLines } from './selection-text';

/**
 * The selection to store with a question, with its document's name and line count.
 *
 * @param access - From `requireWorkspaceAccess`; the document must belong to its workspace.
 * @param input - The selection from the request.
 * @returns The selection, or `not_found` for a document of another workspace.
 */
export async function resolveSelection(access: WorkspaceAccess, input: SelectionInput): Promise<ChatResult<MessageSelection>> {
	const rows = await attempt('Could not load the selected document.', () =>
		db
			.select({ name: documents.name })
			.from(documents)
			.where(and(eq(documents.id, input.documentId), eq(documents.workspaceId, access.workspaceId)))
			.limit(1)
	);
	if (!rows.ok) return rows;
	const [document] = rows.data;
	if (!document) return failure('not_found', 'Document not found.');
	return success({ documentId: input.documentId, documentName: document.name, kind: 'text', lines: countLines(input.text), page: input.page, text: input.text });
}
