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

export { AVATAR_CONTENT_TYPES, MAX_AVATAR_BYTES, useUploadAvatar } from './account/avatar';
export { useDeleteAccount, useSendDeletionCode } from './account/deletion';
export { accountKeys, type Me, meQuery, meSchema } from './account/me';
export { ClientError, type ClientErrorCode } from './api/errors';
export { type Page, pageParams, pageSchema } from './api/page';
export { type ClientResult, readEnvelope, requestApi } from './api/request';
export { USAGE_FEATURES, type Usage, type UsageEvent, type UsageFeature, usageEventSchema, usageEventsOf, usageKeys, usageQuery, usageSchema } from './billing/usage';
export {
	type ChatMessage,
	type ConversationPage,
	type ConversationSummary,
	chatMessageSchema,
	conversationKeys,
	conversationPageSchema,
	conversationQuery,
	conversationSchema,
	conversationsQuery,
	useCreateConversation,
	useDeleteConversation,
	useRenameConversation,
} from './chat/conversations';
export {
	type ChatCitation,
	type ChatEntry,
	type ChatEntryPart,
	CITATION_HREF_PREFIX,
	citationNumber,
	citedNumbers,
	fromStoredMessage,
	fromUIMessage,
	linkCitations,
	type ReportAction,
	type ReportActionKind,
} from './chat/entries';
export { type ReportRunStatus, useReportRun } from './chat/report-run';
export { chatSelectionLimit, clearChatSelections, removeChatSelection, selectedLines, selectForChat, useChatSelections } from './chat/selection';
export { uploadSelectionImage } from './chat/selection-images';
export {
	type ChatSelection,
	chatSelectionSchema,
	type ImageSelection,
	MAX_IMAGE_SELECTIONS,
	MAX_SELECTIONS,
	type SelectionInput,
	type SelectionLimit,
	selectionInput,
	selectionLimit,
	type TextSelection,
} from './chat/selection-schema';
export { type ConversationChat, chatErrorCode, historyEntries, lastQuestionDocuments, mergeEntries, type PendingQuestion, pendingQuestion, useConversationChat } from './chat/use-conversation-chat';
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
	figuresQuery,
	highlightQuery,
	highlightSchema,
	type PageFigure,
	type ProgressToken,
	pageFiguresSchema,
	progressTokenQuery,
	progressTokenSchema,
	retryDocument,
	type SignedUpload,
	signDocumentUpload,
	signedUploadSchema,
	useDeleteDocument,
} from './documents/documents';
export { checkFiles, DOCUMENT_CONTENT_TYPES, type FileCheck, type FileRejection, type PickedFile, type UploadLimits } from './documents/files';
export { type DocumentProcessing, type ProcessingStage, pickIngestRun, processingStageSchema, type TaggedRun, useDocumentProcessing, useUploadProcessing } from './documents/processing';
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
	useRetryDocument,
	useUploadDocuments,
} from './documents/uploads';
export { toViewportRect, type ViewportRect } from './documents/viewport-rect';
export { ANSWER_LANGUAGES, type Preferences, type PreferencesUpdate, preferencesQuery, preferencesSchema, profileKeys, useUpdatePreferences } from './profile/preferences';
export { type Tour, tourSchema, useCompleteTour } from './profile/tour';
export { getQueryClient, makeQueryClient } from './query-client/query-client';
export { type RevisionAdapterOptions, revisionAdapter, type SaveStatus, useVersionCommits, type VersionCommits } from './reports/editor';
export {
	type NewReport,
	type PendingRevision,
	pendingRevisionQuery,
	type ReadyRevision,
	type ReportStatus,
	type ReportSummary,
	type ReportVersion,
	refetchReport,
	reportKeys,
	reportPath,
	reportQuery,
	reportSchema,
	reportStatusSchema,
	reportsQuery,
	setCachedReportStatus,
	useAcceptRevision,
	useCreateReport,
	useDeleteReport,
	useExportReportPdf,
	useRejectRevision,
	useRenameReport,
	type VersionSummary,
	versionQuery,
	versionSchema,
	versionSummarySchema,
} from './reports/reports';
export { type RevisionDiff, type RevisionDiffRow, revisionDiff } from './reports/revision-diff';
export { type FollowedRun, followReportRun, useFollowedReportIds } from './reports/run-store';
export { useReportRunProgress } from './reports/runs';
export { type Commit, commitVersion, useRestoreVersion, versionsQuery } from './reports/versions';
export { canCreateWorkspace, useCreateWorkspace, useDeleteWorkspace, useRenameWorkspace, type WorkspaceSummary, workspaceKeys, workspaceSchema, workspacesQuery } from './workspaces/workspaces';
