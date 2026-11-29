/**
 * Deterministic object keys for workspace documents and reports. The same
 * input always yields the same key, so a retried task overwrites its previous
 * output instead of leaving duplicates behind.
 *
 * ```text
 * private/workspaces/{workspaceId}/documents/{documentId}/source.pdf
 * private/workspaces/{workspaceId}/documents/{documentId}/thumbnail.webp
 * private/workspaces/{workspaceId}/documents/{documentId}/tmp/pages/{page}.png
 * private/workspaces/{workspaceId}/documents/{documentId}/tmp/assets/{assetId}.png
 * private/workspaces/{workspaceId}/reports/{reportId}/versions/{versionId}.pdf
 * public/users/{userId}/avatar/{uuid}.{ext}
 * ```
 *
 * {@link workspacePrefix} and {@link documentPrefix} cover everything a
 * workspace or document owns, for deleting it with `Storage.deleteByPrefix`.
 *
 * Temporary objects (page renders and figure images) only exist so a vision
 * LLM can read them through a presigned URL. They share the
 * {@link documentTmpPrefix} of their document and are removed with
 * `Storage.deleteByPrefix` when processing ends.
 *
 * @module
 */

import { z } from 'zod';
import { failure, fromZodError, success } from '../errors';
import { idSegmentSchema } from '../schemas';
import type { StorageResult } from '../types';

const documentSchema = z.object({ documentId: idSegmentSchema, workspaceId: idSegmentSchema });
const pageSchema = documentSchema.extend({ page: z.number().int({ error: 'The page must be a whole number.' }).min(1, { error: 'Pages start at 1.' }) });
const assetSchema = documentSchema.extend({ assetId: idSegmentSchema });
const reportVersionSchema = z.object({ reportId: idSegmentSchema, versionId: idSegmentSchema, workspaceId: idSegmentSchema });
const reportSchema = z.object({ reportId: idSegmentSchema, workspaceId: idSegmentSchema });
const workspaceSchema = z.object({ workspaceId: idSegmentSchema });
const userSchema = z.object({ userId: idSegmentSchema });

/** Identifies a document inside a workspace. */
export type DocumentKeyInput = z.input<typeof documentSchema>;
/** Identifies one rendered page (1-based) of a document. */
export type PageKeyInput = z.input<typeof pageSchema>;
/** Identifies one extracted figure image of a document. */
export type AssetKeyInput = z.input<typeof assetSchema>;
/** Identifies a version of a report inside a workspace. */
export type ReportVersionKeyInput = z.input<typeof reportVersionSchema>;

/** The workspace and the report. */
export type ReportKeyInput = z.input<typeof reportSchema>;
/** Identifies a workspace. */
export type WorkspaceKeyInput = z.input<typeof workspaceSchema>;
/** Identifies a user. */
export type UserKeyInput = z.input<typeof userSchema>;

/** The folder of every object of a workspace, ending with `/`: `private/workspaces/{workspaceId}/`. */
export function workspacePrefix(input: WorkspaceKeyInput): StorageResult<string> {
	return build(workspaceSchema, input, ({ workspaceId }) => `${workspaceRoot(workspaceId)}/`);
}

/** The folder of every object of a document, ending with `/`: `.../documents/{documentId}/`. */
export function documentPrefix(input: DocumentKeyInput): StorageResult<string> {
	return build(documentSchema, input, ({ documentId, workspaceId }) => `${documentRoot(workspaceId, documentId)}/`);
}

/**
 * The `prefix` of a browser upload of a document's original, relative to the
 * visibility root (`Storage.createUpload` adds `private/` and a generated file
 * name): `workspaces/{workspaceId}/documents/{documentId}`. The resulting key
 * is inside {@link documentPrefix}, so deleting the document removes it.
 */
export function documentUploadPrefix(input: DocumentKeyInput): StorageResult<string> {
	return build(documentSchema, input, ({ documentId, workspaceId }) => `workspaces/${workspaceId}/documents/${documentId}`);
}

/** The uploaded original: `.../documents/{documentId}/source.pdf`. */
export function documentSourceKey(input: DocumentKeyInput): StorageResult<string> {
	return build(documentSchema, input, ({ documentId, workspaceId }) => `${documentRoot(workspaceId, documentId)}/source.pdf`);
}

/** The preview of a document's first page, for the gallery: `.../documents/{documentId}/thumbnail.webp`. Deleted with the document's prefix. */
export function documentThumbnailKey(input: DocumentKeyInput): StorageResult<string> {
	return build(documentSchema, input, ({ documentId, workspaceId }) => `${documentRoot(workspaceId, documentId)}/thumbnail.webp`);
}

/** The folder of every temporary object of a document, ending with `/`: `.../documents/{documentId}/tmp/`. */
export function documentTmpPrefix(input: DocumentKeyInput): StorageResult<string> {
	return build(documentSchema, input, ({ documentId, workspaceId }) => `${documentRoot(workspaceId, documentId)}/tmp/`);
}

/** A temporary page render: `.../documents/{documentId}/tmp/pages/{page}.png`. */
export function pageRenderKey(input: PageKeyInput): StorageResult<string> {
	return build(pageSchema, input, ({ documentId, page, workspaceId }) => `${documentRoot(workspaceId, documentId)}/tmp/pages/${page}.png`);
}

/** A temporary figure image: `.../documents/{documentId}/tmp/assets/{assetId}.png`. */
export function figureAssetKey(input: AssetKeyInput): StorageResult<string> {
	return build(assetSchema, input, ({ assetId, documentId, workspaceId }) => `${documentRoot(workspaceId, documentId)}/tmp/assets/${assetId}.png`);
}

/** Every object of a report (its exported PDFs): `private/workspaces/{workspaceId}/reports/{reportId}/`, e.g. for `deleteByPrefix` when it is deleted. */
export function reportPrefix(input: ReportKeyInput): StorageResult<string> {
	return build(reportSchema, input, ({ reportId, workspaceId }) => `${workspaceRoot(workspaceId)}/reports/${reportId}/`);
}

/** The exported PDF of a report version: `private/workspaces/{workspaceId}/reports/{reportId}/versions/{versionId}.pdf`. */
export function reportVersionKey(input: ReportVersionKeyInput): StorageResult<string> {
	return build(reportVersionSchema, input, ({ reportId, versionId, workspaceId }) => `${workspaceRoot(workspaceId)}/reports/${reportId}/versions/${versionId}.pdf`);
}

/**
 * The `prefix` of a browser upload of an image selected in the viewer (a
 * figure or an area of a page), relative to the visibility root
 * (`Storage.createUpload` adds `private/` and a generated file name):
 * `selections/{workspaceId}/{documentId}`. The resulting key is inside
 * {@link selectionImagePrefix}. Selected images live under their own root,
 * {@link SELECTIONS_ROOT}, so one S3 lifecycle rule expires them.
 */
export function selectionImageUploadPrefix(input: DocumentKeyInput): StorageResult<string> {
	return build(documentSchema, input, ({ documentId, workspaceId }) => `selections/${workspaceId}/${documentId}`);
}

/** Every image selected in a document, ending with `/`: `private/selections/{workspaceId}/{documentId}/`, e.g. to check a key or delete them with the document. */
export function selectionImagePrefix(input: DocumentKeyInput): StorageResult<string> {
	return build(documentSchema, input, ({ documentId, workspaceId }) => `${SELECTIONS_ROOT}${workspaceId}/${documentId}/`);
}

/** Every image selected in a workspace, ending with `/`: `private/selections/{workspaceId}/`, e.g. to delete them with the workspace. */
export function workspaceSelectionsPrefix(input: WorkspaceKeyInput): StorageResult<string> {
	return build(workspaceSchema, input, ({ workspaceId }) => `${SELECTIONS_ROOT}${workspaceId}/`);
}

/**
 * The `prefix` of a browser upload of a user's avatar, relative to the
 * visibility root (`Storage.createUpload` adds `public/` and a generated file
 * name): `users/{userId}/avatar`. The resulting key is inside {@link avatarPrefix}.
 */
export function avatarUploadPrefix(input: UserKeyInput): StorageResult<string> {
	return build(userSchema, input, ({ userId }) => `users/${userId}/avatar`);
}

/** Every avatar of a user, ending with `/`: `public/users/{userId}/avatar/`, e.g. to check a key or delete the previous avatars. */
export function avatarPrefix(input: UserKeyInput): StorageResult<string> {
	return build(userSchema, input, ({ userId }) => `public/users/${userId}/avatar/`);
}

/** The root of every selected image: the prefix of their S3 lifecycle rule. */
export const SELECTIONS_ROOT = 'private/selections/';

function workspaceRoot(workspaceId: string): string {
	return `private/workspaces/${workspaceId}`;
}

function documentRoot(workspaceId: string, documentId: string): string {
	return `${workspaceRoot(workspaceId)}/documents/${documentId}`;
}

function build<S extends z.ZodType>(schema: S, input: z.input<S>, format: (parsed: z.output<S>) => string): StorageResult<string> {
	const parsed = schema.safeParse(input);
	return parsed.success ? success(format(parsed.data)) : failure(fromZodError('validation_error', 'Invalid key input.', parsed.error));
}
