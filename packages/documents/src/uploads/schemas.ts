/**
 * Zod schemas of the upload routes.
 *
 * @module
 */

import { z } from 'zod';

/** Content types that `ingest-document` has an extractor for. */
export const DOCUMENT_CONTENT_TYPES = ['application/pdf'] as const;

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

/** Body of signing an upload. */
export type SignUploadBody = z.output<typeof signUploadBodySchema>;
