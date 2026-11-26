/**
 * `@paperly/client`: the client data of the app with TanStack Query. One
 * folder per domain with its query keys, queries and mutations; every fetcher
 * reads the `@paperly/api` envelope and validates it with Zod. Queries and
 * mutations fail with a typed {@link ClientError}.
 *
 * @example
 * ```tsx
 * import { useCreateWorkspace, workspacesQuery } from '@paperly/client';
 * import { useQuery } from '@tanstack/react-query';
 *
 * const { data: workspaces } = useQuery(workspacesQuery());
 * const create = useCreateWorkspace(); // refetches workspacesQuery on success
 * create.mutate('Research', { onError: error => console.error(error.code) });
 * ```
 *
 * @packageDocumentation
 */

export { accountKeys, type Me, meQuery, meSchema } from './account/me';
export { ClientError, type ClientErrorCode } from './api/errors';
export { type Page, pageParams, pageSchema } from './api/page';
export { type ClientResult, readEnvelope, requestApi } from './api/request';
export {
	boundingBoxSchema,
	type CitationHighlight,
	confirmDocumentUpload,
	type DocumentSummary,
	deleteDocument,
	documentKeys,
	documentSchema,
	documentStatusSchema,
	documentsQuery,
	documentUrlQuery,
	documentUrlSchema,
	highlightQuery,
	highlightSchema,
	type ProgressToken,
	progressTokenQuery,
	progressTokenSchema,
	type SignedUpload,
	signDocumentUpload,
	signedUploadSchema,
	useDeleteDocument,
} from './documents/documents';
export { checkFiles, DOCUMENT_CONTENT_TYPES, type FileCheck, type FileRejection, type PickedFile, type UploadLimits } from './documents/files';
export { type DocumentProcessing, type ProcessingStage, processingStageSchema, useDocumentProcessing, useUploadProcessing } from './documents/processing';
export {
	type DocumentUploadItem,
	dismissRejections,
	finishUpload,
	type RejectedFile,
	type UploadFailure,
	type UploadState,
	useAddDocuments,
	useDocumentUploads,
	useFileRejections,
	useRemoveUpload,
	useUploadDocuments,
	withHeaders,
} from './documents/uploads';
export { toViewportRect, type ViewportRect } from './documents/viewport-rect';
export { getQueryClient, makeQueryClient } from './query-client/query-client';
export { canCreateWorkspace, useCreateWorkspace, type WorkspaceSummary, workspaceKeys, workspaceSchema, workspacesQuery } from './workspaces/workspaces';
