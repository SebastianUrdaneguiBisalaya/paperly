/**
 * Public types of the `@paperly/storage` package. Input types are inferred from
 * the Zod schemas, so the types and the runtime validation never drift apart.
 *
 * @module
 */

import type { z } from 'zod';
import type { StorageError } from './errors';
import type {
	copyRequestSchema,
	credentialsSchema,
	downloadDefaultsSchema,
	downloadRequestSchema,
	listRequestSchema,
	metadataSchema,
	putRequestSchema,
	storageConfigSchema,
	uploadDefaultsSchema,
	uploadRequestSchema,
	visibilitySchema,
} from './schemas';

/* -------------------------------------------------------------------------- */
/*                                   Inputs                                   */
/* -------------------------------------------------------------------------- */

/** Who can read a stored file: `private` (presigned URLs only) or `public`. */
export type Visibility = z.output<typeof visibilitySchema>;

/** User-defined metadata stored with an object. */
export type ObjectMetadata = z.input<typeof metadataSchema>;

/**
 * A request to sign one browser upload.
 *
 * @example
 * ```ts
 * const request: UploadRequest = {
 * 	filename: 'scan.png',
 * 	contentType: 'image/png',
 * 	size: 482_133,
 * 	prefix: `users/${userId}/scans`,
 * 	visibility: 'private',
 * };
 * ```
 */
export type UploadRequest = z.input<typeof uploadRequestSchema>;

/** A request to sign a temporary download URL. */
export type DownloadRequest = z.input<typeof downloadRequestSchema>;

/** A request to list the objects under a folder. */
export type ListRequest = z.input<typeof listRequestSchema>;

/** A server-side copy or move to a new, generated key. */
export type CopyRequest = z.input<typeof copyRequestSchema>;

/** A server-side write of bytes to an exact key. */
export type PutRequest = z.input<typeof putRequestSchema>;

/** Static AWS credentials. */
export type StorageCredentials = z.input<typeof credentialsSchema>;

/** Limits applied to every upload. */
export type UploadDefaults = z.input<typeof uploadDefaultsSchema>;

/** Defaults applied to every download URL. */
export type DownloadDefaults = z.input<typeof downloadDefaultsSchema>;

/** Options for `Storage.create`. */
export type StorageConfig = z.input<typeof storageConfigSchema>;

/** Environment variables read by `Storage.fromEnv`. */
export interface StorageEnvironment {
	/** Static access key id. Omitted: the default credential provider chain. */
	readonly AWS_ACCESS_KEY_ID?: string;
	/** The AWS region of the bucket. */
	readonly AWS_REGION?: string;
	/** The S3 bucket name. */
	readonly AWS_S3_BUCKET?: string;
	/** Static secret access key. */
	readonly AWS_SECRET_ACCESS_KEY?: string;
	/** Session token for temporary credentials. */
	readonly AWS_SESSION_TOKEN?: string;
	/** Base URL of public objects, e.g. a CloudFront distribution. */
	readonly STORAGE_PUBLIC_BASE_URL?: string;
	/** `"true"` to send `acl: public-read` on public uploads. */
	readonly STORAGE_PUBLIC_READ_ACL?: string;
	/** Any other variable; ignored. Allows passing `process.env` directly. */
	readonly [name: string]: string | undefined;
}

/* -------------------------------------------------------------------------- */
/*                                   Outputs                                  */
/* -------------------------------------------------------------------------- */

/**
 * A signed browser upload. The client sends a `PUT` to `url` with the file as
 * the body and every entry of `headers`; the browser sets `Content-Length`
 * from the file, which must be exactly `size` bytes.
 *
 * @example
 * ```ts
 * await fetch(upload.url, { body: file, headers: upload.headers, method: upload.method }); // 200 on success
 * ```
 */
export interface PresignedUpload {
	/** The content type the client must upload. */
	readonly contentType: string;
	/** When the policy stops being accepted. */
	readonly expiresAt: Date;
	/** Headers to send with the PUT, exactly as given (they are signed). */
	readonly headers: Readonly<Record<string, string>>;
	/** The generated key; persist it to reference the file later. */
	readonly key: string;
	/** Always `PUT`. */
	readonly method: 'PUT';
	/** The permanent public URL for `public` uploads; `null` for private ones. */
	readonly publicUrl: string | null;
	/** The exact size in bytes S3 will accept. */
	readonly size: number;
	/** The presigned URL to PUT the file to. */
	readonly url: string;
	/** Who can read the file once uploaded. */
	readonly visibility: Visibility;
}

/** A temporary download URL. */
export interface PresignedDownload {
	/** When the URL stops working. */
	readonly expiresAt: Date;
	/** The object it points to. */
	readonly key: string;
	/** The signed `GET` URL. */
	readonly url: string;
}

/** An object's metadata, as returned by `Storage.head`. */
export interface StoredObject {
	/** The object's MIME type, or `null` when S3 has none. */
	readonly contentType: string | null;
	/** The entity tag (without quotes), or `null` when unavailable. */
	readonly etag: string | null;
	/** The object's key. */
	readonly key: string;
	/** When the object was last written, or `null` when unavailable. */
	readonly lastModified: Date | null;
	/** User-defined metadata. */
	readonly metadata: Readonly<Record<string, string>>;
	/** The permanent public URL for `public` objects; `null` for private ones. */
	readonly publicUrl: string | null;
	/** Size in bytes. */
	readonly size: number;
	/** Derived from the key's root. */
	readonly visibility: Visibility;
}

/** An entry of a {@link ObjectPage}. */
export interface ListedObject {
	/** The entity tag (without quotes), or `null` when unavailable. */
	readonly etag: string | null;
	/** The object's key. */
	readonly key: string;
	/** When the object was last written, or `null` when unavailable. */
	readonly lastModified: Date | null;
	/** Size in bytes. */
	readonly size: number;
	/** Derived from the key's root. */
	readonly visibility: Visibility;
}

/** One page of `Storage.list`. */
export interface ObjectPage {
	/** Objects in key order. */
	readonly items: readonly ListedObject[];
	/** Pass it as `cursor` to fetch the next page; `null` on the last page. */
	readonly nextCursor: string | null;
}

/** A reference to an object written by the service. */
export interface ObjectReference {
	/** The object's key. */
	readonly key: string;
	/** The permanent public URL for `public` objects; `null` for private ones. */
	readonly publicUrl: string | null;
	/** Derived from the key's root. */
	readonly visibility: Visibility;
}

/** An object's bytes, as returned by `Storage.get`. */
export interface ObjectContent {
	/** The object's bytes. */
	readonly body: Uint8Array;
	/** The object's MIME type, or `null` when S3 has none. */
	readonly contentType: string | null;
	/** The object's key. */
	readonly key: string;
	/** Size in bytes. */
	readonly size: number;
}

/** A key that `Storage.deleteMany` could not delete. */
export interface DeleteFailure {
	/** S3's error code, e.g. `AccessDenied`. */
	readonly code: string;
	/** The key that was not deleted. */
	readonly key: string;
	/** S3's error message. */
	readonly message: string;
}

/** The outcome of `Storage.deleteMany` and `Storage.deleteByPrefix`. */
export interface DeleteReport {
	/** Keys deleted (or that did not exist; S3 deletes are idempotent). */
	readonly deleted: readonly string[];
	/** Keys S3 refused to delete. */
	readonly failed: readonly DeleteFailure[];
}

/* -------------------------------------------------------------------------- */
/*                                   Results                                  */
/* -------------------------------------------------------------------------- */

/** A successful operation carrying its data. */
export interface StorageSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link StorageError}. */
export interface StorageFailure {
	readonly data?: undefined;
	readonly error: StorageError;
	readonly ok: false;
}

/**
 * The outcome of every storage operation. Errors are always returned, never
 * thrown, so callers must check `ok` before reading `data`.
 *
 * @example
 * ```ts
 * const result = await storage.createDownload({ key });
 * if (!result.ok) return console.error(result.error.code, result.error.issues);
 * redirect(result.data.url);
 * ```
 */
export type StorageResult<T> = StorageSuccess<T> | StorageFailure;
