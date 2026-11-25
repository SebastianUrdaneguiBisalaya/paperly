/**
 * The only place that knows document formats: one extractor per MIME type.
 * Supporting a new format is adding its extractor here.
 *
 * @module
 */

import type { DocumentExtractor, ExtractionErrorCode } from '@paperly/blocks';
import { pdfExtractor } from '@paperly/pdf';

const EXTRACTORS: Readonly<Record<string, DocumentExtractor>> = {
	'application/pdf': pdfExtractor,
};

/** The extractor of a content type, or `null` when the format is not supported. */
export function extractorFor(contentType: string): DocumentExtractor | null {
	return EXTRACTORS[contentType] ?? null;
}

/** Extraction errors a retry cannot fix (the file itself is the problem). */
const PERMANENT_ERRORS: ReadonlySet<ExtractionErrorCode> = new Set(['validation_error', 'unsupported_format', 'invalid_document', 'malformed_document', 'password_required', 'incorrect_password']);

/** Whether an extraction error is worth retrying. */
export function isRetryable(code: ExtractionErrorCode): boolean {
	return !PERMANENT_ERRORS.has(code);
}
