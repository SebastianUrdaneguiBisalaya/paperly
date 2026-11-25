/**
 * Zod schemas of the document routes.
 *
 * @module
 */

import { z } from 'zod';

/** Content types that `ingest-document` has an extractor for. */
export const DOCUMENT_CONTENT_TYPES = ['application/pdf'] as const;

/** Most blocks one citation highlight can ask for. */
export const MAX_HIGHLIGHT_BLOCKS = 100;

/** `[workspaceId]/documents/[documentId]` route segments. Invalid workspace ids reach `requireWorkspaceAccess` (404). */
export const documentParamsSchema = z.object({ documentId: z.string(), workspaceId: z.string() });

/** Body of signing an upload. The size is enforced by S3; the plan limits by `checkQuota`. */
export const signUploadBodySchema = z.object({
	contentType: z.enum(DOCUMENT_CONTENT_TYPES),
	/** The original file name, shown in the UI. */
	name: z
		.string()
		.trim()
		.min(1)
		.max(255)
		.regex(/^[^\p{Cc}]*$/u, { error: 'The name must not contain control characters.' }),
	sizeBytes: z.int().positive(),
});

/** Query of a citation highlight: the cited block ids, comma-separated (`?blockIds=b1,b2`). */
export const highlightQuerySchema = z.object({
	blockIds: z
		.string()
		.transform(value => [...new Set(value.split(',').map(id => id.trim()))].filter(id => id.length > 0))
		.pipe(z.array(z.string()).min(1).max(MAX_HIGHLIGHT_BLOCKS)),
});

/** Body of signing an upload. */
export type SignUploadBody = z.output<typeof signUploadBodySchema>;
