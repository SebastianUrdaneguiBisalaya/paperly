/**
 * `@paperly/documents`: the documents of a workspace. Browser uploads are
 * signed (presigned PUT) and confirmed, which starts `ingest-document`; the
 * viewer gets a presigned URL of the original and the highlight of each
 * citation; processing is followed with a scoped Trigger.dev token. File
 * bytes never pass through here. Every function takes the `WorkspaceAccess`
 * granted by `requireWorkspaceAccess` from `@paperly/auth`.
 *
 * @example
 * ```ts
 * import { signDocumentUpload } from '@paperly/documents';
 *
 * const signed = await signDocumentUpload(access.data, { contentType: 'application/pdf', name: 'Thesis.pdf', sizeBytes: 812_331 });
 * if (!signed.ok) return fromDocumentError(signed.error); // quota_exceeded, ...
 * ```
 *
 * @packageDocumentation
 */

export { DocumentError, type DocumentErrorCode, type DocumentErrorOptions, type DocumentFailure, type DocumentResult, type DocumentSuccess } from './errors';
export { listPageFigures, type PageFigure } from './figures/figures';
export { figuresQuerySchema } from './figures/schemas';
export { getCitationHighlight } from './highlights/highlight';
export { highlightQuerySchema, MAX_HIGHLIGHT_BLOCKS } from './highlights/schemas';
export { type CitationHighlight, type HighlightBox, toHighlight } from './highlights/to-highlight';
export { type DocumentSummary, deleteDocument, getDocumentUrl, listDocuments } from './library/library';
export { type ListDocumentsQuery, listDocumentsQuerySchema, MAX_DOCUMENT_QUERY_LENGTH } from './library/schemas';
export { createDocumentProgressToken, type DocumentProgressToken, documentRunTag } from './progress/progress';
export { type RetriedDocument, retryDocument } from './retry/retry';
export { type DocumentScopeInput, documentScopeSchema, MAX_SCOPE_DOCUMENTS } from './scope/schemas';
export { resolveDocumentScope } from './scope/scope';
export type { DocumentScope } from './scope/to-scope';
export type { DocumentStatus } from './shared/find-document';
export { documentParamsSchema } from './shared/schemas';
export { DOCUMENT_CONTENT_TYPES, type SignUploadBody, signUploadBodySchema } from './uploads/schemas';
export { type ConfirmedUpload, confirmDocumentUpload, type DocumentUpload, signDocumentUpload } from './uploads/uploads';
