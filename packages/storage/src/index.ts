/**
 * `@paperly/storage`: a fully typed Amazon S3 file service validated with Zod.
 *
 * It signs browser uploads (presigned PUT with enforced content type and exact
 * size) and downloads (presigned GET), and manages objects: metadata, listing,
 * copy, move and deletion (by key or by prefix). Trigger.dev tasks can also
 * `put` and `get` bytes directly; Next.js routes never do. Deterministic keys
 * for documents, temporary renders and reports come from the key builder. Each upload
 * is `private` (presigned URLs only) or `public` (permanent public URL).
 * Every error is returned as a {@link StorageResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { Storage } from '@paperly/storage';
 *
 * const created = Storage.fromEnv(); // AWS_REGION, AWS_S3_BUCKET, ...
 * if (!created.ok) return console.error(created.error.issues);
 *
 * const result = await created.data.createUploads([
 * 	{ filename: 'page-1.png', contentType: 'image/png', size: 381_002, prefix: `users/${userId}/scans` },
 * 	{ filename: 'avatar.webp', contentType: 'image/webp', size: 52_410, prefix: `users/${userId}/avatars`, visibility: 'public' },
 * ]);
 *
 * if (!result.ok) console.error(result.error.code, result.error.issues);
 * ```
 *
 * @packageDocumentation
 */

export { StorageError, type StorageErrorCode, type StorageErrorOptions } from './errors';
export {
	type AssetKeyInput,
	avatarPrefix,
	avatarUploadPrefix,
	type DocumentKeyInput,
	documentPrefix,
	documentSourceKey,
	documentThumbnailKey,
	documentTmpPrefix,
	documentUploadPrefix,
	figureAssetKey,
	type PageKeyInput,
	pageRenderKey,
	type ReportKeyInput,
	type ReportVersionKeyInput,
	reportPrefix,
	reportVersionKey,
	SELECTIONS_ROOT,
	selectionImagePrefix,
	selectionImageUploadPrefix,
	type UserKeyInput,
	type WorkspaceKeyInput,
	workspacePrefix,
	workspaceSelectionsPrefix,
} from './keys';
export {
	DEFAULT_ALLOWED_CONTENT_TYPES,
	DEFAULT_DOWNLOAD_EXPIRES_IN,
	DEFAULT_MAX_UPLOAD_BYTES,
	DEFAULT_UPLOAD_EXPIRES_IN,
	MAX_DELETE_BATCH,
	MAX_EXPIRES_IN,
	MAX_SIGN_BATCH,
	MAX_UPLOAD_BYTES,
} from './schemas';
export { Storage } from './storage';
export type {
	CopyRequest,
	DeleteFailure,
	DeleteReport,
	DownloadDefaults,
	DownloadRequest,
	ListedObject,
	ListRequest,
	ObjectContent,
	ObjectMetadata,
	ObjectPage,
	ObjectReference,
	PresignedDownload,
	PresignedUpload,
	PutRequest,
	StorageConfig,
	StorageCredentials,
	StorageEnvironment,
	StorageFailure,
	StorageResult,
	StorageSuccess,
	StoredObject,
	UploadDefaults,
	UploadRequest,
	Visibility,
} from './types';
