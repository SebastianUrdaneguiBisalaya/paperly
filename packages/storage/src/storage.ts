/**
 * The file storage service, backed by Amazon S3.
 *
 * @module
 */

import { CopyObjectCommand, DeleteObjectCommand, DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { z } from 'zod';
import { failure, fromZodError, StorageError, type StorageErrorCode, success } from './errors';
import {
	copyRequestSchema,
	downloadBatchSchema,
	downloadRequestSchema,
	keyPrefixSchema,
	keySchema,
	keysSchema,
	listRequestSchema,
	MAX_DELETE_BATCH,
	putRequestSchema,
	storageConfigSchema,
	uploadBatchSchema,
	uploadRequestSchema,
} from './schemas';
import type {
	CopyRequest,
	DeleteFailure,
	DeleteReport,
	DownloadRequest,
	ListRequest,
	ObjectContent,
	ObjectPage,
	ObjectReference,
	PresignedDownload,
	PresignedUpload,
	PutRequest,
	StorageConfig,
	StorageEnvironment,
	StorageResult,
	StoredObject,
	UploadRequest,
	Visibility,
} from './types';

type ParsedConfig = z.output<typeof storageConfigSchema>;
type ParsedUpload = z.output<typeof uploadRequestSchema>;
type ParsedDownload = z.output<typeof downloadRequestSchema>;
type ParsedCopy = z.output<typeof copyRequestSchema>;

/** Maps S3 error names to {@link StorageErrorCode}s; unlisted names become `transport_error`. */
const S3_ERROR_CODES: Readonly<Record<string, StorageErrorCode>> = {
	AccessDenied: 'unauthorized',
	AllAccessDisabled: 'unauthorized',
	CredentialsProviderError: 'unauthorized',
	EntityTooLarge: 'validation_error',
	ExpiredToken: 'unauthorized',
	InvalidAccessKeyId: 'unauthorized',
	InvalidArgument: 'validation_error',
	InvalidObjectState: 'validation_error',
	InvalidRequest: 'validation_error',
	InvalidToken: 'unauthorized',
	KeyTooLongError: 'validation_error',
	NoSuchBucket: 'not_found',
	NoSuchKey: 'not_found',
	NotFound: 'not_found',
	RequestLimitExceeded: 'rate_limited',
	SignatureDoesNotMatch: 'unauthorized',
	SlowDown: 'rate_limited',
	Throttling: 'rate_limited',
	ThrottlingException: 'rate_limited',
	TokenRefreshRequired: 'unauthorized',
	TooManyRequestsException: 'rate_limited',
};

/**
 * Signs browser uploads and downloads and manages objects in one S3 bucket.
 * The service never handles file bytes: clients upload straight to S3 with a
 * presigned PUT and read private files through presigned GET URLs.
 *
 * Keys are generated as `<visibility>/<prefix>/<uuid>.<ext>`. Objects under
 * `public/` are meant to be readable by anyone (grant `s3:GetObject` on
 * `public/*` in the bucket policy, or enable `publicReadAcl`); objects under
 * `private/` are only reachable through presigned URLs.
 *
 * Every input is validated with Zod and every failure is returned as a
 * {@link StorageResult}; no method ever throws.
 *
 * @example
 * ```ts
 * const created = Storage.fromEnv(); // AWS_REGION, AWS_S3_BUCKET, ...
 * if (!created.ok) throw created.error;
 * const storage = created.data;
 *
 * // Backend: sign the upload and return it to the client.
 * const upload = await storage.createUpload({
 * 	filename: 'scan.png',
 * 	contentType: 'image/png',
 * 	size: 482_133,
 * 	prefix: `users/${userId}/scans`,
 * });
 *
 * // Later: give the client a temporary link.
 * const download = await storage.createDownload({ key: upload.data.key });
 * ```
 */
export class Storage {
	readonly #client: S3Client;
	readonly #config: ParsedConfig;
	/**
	 * Signs the upload URLs. With the default `requestChecksumCalculation`, the
	 * SDK puts the CRC32 of an empty body in a presigned PUT URL, so S3 would
	 * reject every browser upload; this client computes checksums only when S3
	 * requires them.
	 */
	readonly #uploadSigner: S3Client;

	private constructor(client: S3Client, uploadSigner: S3Client, config: ParsedConfig) {
		this.#client = client;
		this.#uploadSigner = uploadSigner;
		this.#config = config;
	}

	/**
	 * Creates the service from an explicit configuration.
	 *
	 * @param config - Bucket, region, optional credentials and upload/download defaults.
	 * @returns The service, or an `invalid_configuration` error.
	 */
	static create(config: StorageConfig): StorageResult<Storage> {
		const parsed = storageConfigSchema.safeParse(config);
		if (!parsed.success) return failure(fromZodError('invalid_configuration', 'Invalid storage configuration.', parsed.error));

		try {
			const { credentials, region } = parsed.data;
			const options = { region, ...(credentials ? { credentials } : {}) };
			return success(new Storage(new S3Client(options), new S3Client({ ...options, requestChecksumCalculation: 'WHEN_REQUIRED' }), parsed.data));
		} catch (thrown) {
			return failure(unexpectedError('invalid_configuration', thrown instanceof Error ? thrown : new Error('Unexpected storage failure.', { cause: thrown })));
		}
	}

	/**
	 * Creates the service from environment variables: `AWS_REGION`, `AWS_S3_BUCKET`,
	 * `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN`,
	 * `STORAGE_PUBLIC_BASE_URL` and `STORAGE_PUBLIC_READ_ACL`. Without both access
	 * keys the AWS default credential provider chain is used (e.g. an IAM role).
	 *
	 * @param env - The variables to read. Defaults to `process.env`.
	 * @param overrides - Extra configuration; it takes precedence over the environment.
	 * @returns The service, or an `invalid_configuration` error.
	 */
	static fromEnv(env: StorageEnvironment = process.env, overrides: Partial<StorageConfig> = {}): StorageResult<Storage> {
		const { AWS_ACCESS_KEY_ID: accessKeyId, AWS_SECRET_ACCESS_KEY: secretAccessKey, AWS_SESSION_TOKEN: sessionToken } = env;
		const credentials = accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey, ...(sessionToken ? { sessionToken } : {}) } : undefined;
		const publicBaseUrl = env.STORAGE_PUBLIC_BASE_URL || undefined;

		return Storage.create({
			bucket: env.AWS_S3_BUCKET ?? '',
			region: env.AWS_REGION ?? '',
			...(credentials ? { credentials } : {}),
			...(publicBaseUrl ? { publicBaseUrl } : {}),
			publicReadAcl: env.STORAGE_PUBLIC_READ_ACL === 'true',
			...overrides,
		});
	}

	/* ------------------------------------------------------------------------ */
	/*                                  Uploads                                 */
	/* ------------------------------------------------------------------------ */

	/**
	 * Signs one browser upload (presigned PUT). The URL signs the key, the
	 * content type and the exact size (`Content-Length`), so S3 rejects any
	 * other file.
	 *
	 * @param request - The file to upload and where.
	 * @returns The URL to PUT the file to and its headers, or a {@link StorageError}.
	 *
	 * @example
	 * ```ts
	 * const result = await storage.createUpload({
	 * 	filename: 'avatar.webp',
	 * 	contentType: 'image/webp',
	 * 	size: 52_410,
	 * 	prefix: `users/${userId}/avatars`,
	 * 	visibility: 'public',
	 * 	allowedContentTypes: ['image/*'],
	 * 	maxSize: 2 * 1024 * 1024,
	 * });
	 * ```
	 */
	async createUpload(request: UploadRequest): Promise<StorageResult<PresignedUpload>> {
		const parsed = uploadRequestSchema.safeParse(request);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid upload.', parsed.error));

		const issues = this.#uploadIssues(parsed.data);
		if (issues.length > 0) return failure(new StorageError('validation_error', 'Invalid upload.', { issues }));

		return await attempt(() => this.#signUpload(parsed.data));
	}

	/**
	 * Signs up to 100 browser uploads. Every request is validated first; if any is
	 * invalid nothing is signed and every problem is reported, prefixed by its index.
	 *
	 * @param requests - The files to upload.
	 * @returns The uploads to PUT, in the same order, or a {@link StorageError}.
	 */
	async createUploads(requests: readonly UploadRequest[]): Promise<StorageResult<readonly PresignedUpload[]>> {
		const parsed = uploadBatchSchema.safeParse(requests);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid uploads.', parsed.error));

		const issues = parsed.data.flatMap((upload, index) => this.#uploadIssues(upload).map(issue => `${index}.${issue}`));
		if (issues.length > 0) return failure(new StorageError('validation_error', 'Invalid uploads.', { issues }));

		return await attempt(() => Promise.all(parsed.data.map(upload => this.#signUpload(upload))));
	}

	/* ------------------------------------------------------------------------ */
	/*                                 Downloads                                */
	/* ------------------------------------------------------------------------ */

	/**
	 * Signs a temporary `GET` URL for one object (private or public).
	 *
	 * @param request - The key, and optionally the validity, disposition and file name.
	 * @returns The signed URL, or a {@link StorageError}. The object's existence is not checked.
	 *
	 * @example
	 * ```ts
	 * const result = await storage.createDownload({ key, filename: 'Invoice March.pdf' });
	 * ```
	 */
	async createDownload(request: DownloadRequest): Promise<StorageResult<PresignedDownload>> {
		const parsed = downloadRequestSchema.safeParse(request);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid download.', parsed.error));

		return await attempt(() => this.#signDownload(parsed.data));
	}

	/**
	 * Signs temporary `GET` URLs for up to 100 objects.
	 *
	 * @param requests - The objects to download.
	 * @returns The signed URLs, in the same order, or a {@link StorageError}.
	 */
	async createDownloads(requests: readonly DownloadRequest[]): Promise<StorageResult<readonly PresignedDownload[]>> {
		const parsed = downloadBatchSchema.safeParse(requests);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid downloads.', parsed.error));

		return await attempt(() => Promise.all(parsed.data.map(download => this.#signDownload(download))));
	}

	/**
	 * Builds the permanent URL of a public object. No request is made.
	 *
	 * @param key - A key under `public/`.
	 * @returns The URL, or a `validation_error` for private or invalid keys.
	 */
	getPublicUrl(key: string): StorageResult<string> {
		const parsed = keySchema.safeParse(key);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid key.', parsed.error));

		const url = this.#publicUrl(parsed.data);
		return url ? success(url) : failure(new StorageError('validation_error', 'Invalid key.', { issues: ['key: Only "public/" objects have a public URL.'] }));
	}

	/* ------------------------------------------------------------------------ */
	/*                                 Metadata                                 */
	/* ------------------------------------------------------------------------ */

	/**
	 * Reads an object's metadata without downloading it, e.g. to confirm that a
	 * client finished its upload.
	 *
	 * @param key - The object's key.
	 * @returns The metadata, a `not_found` error, or another {@link StorageError}.
	 */
	async head(key: string): Promise<StorageResult<StoredObject>> {
		const parsed = keySchema.safeParse(key);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid key.', parsed.error));

		return await attempt(async () => {
			const output = await this.#client.send(new HeadObjectCommand({ Bucket: this.#config.bucket, Key: parsed.data }));
			return {
				contentType: output.ContentType ?? null,
				etag: stripQuotes(output.ETag),
				key: parsed.data,
				lastModified: output.LastModified ?? null,
				metadata: output.Metadata ?? {},
				publicUrl: this.#publicUrl(parsed.data),
				size: output.ContentLength ?? 0,
				visibility: visibilityOf(parsed.data),
			};
		});
	}

	/**
	 * Checks whether an object exists.
	 *
	 * @param key - The object's key.
	 * @returns `true` or `false`, or a {@link StorageError} for any failure other than "not found".
	 */
	async exists(key: string): Promise<StorageResult<boolean>> {
		const result = await this.head(key);
		if (result.ok) return success(true);
		return result.error.code === 'not_found' ? success(false) : result;
	}

	/**
	 * Lists the objects under a folder, up to `limit` per page.
	 *
	 * @param request - The visibility root, folder, page size and cursor.
	 * @returns One page of objects, or a {@link StorageError}.
	 *
	 * @example
	 * ```ts
	 * let cursor: string | undefined;
	 * do {
	 * 	const page = await storage.list({ prefix: `users/${userId}`, cursor });
	 * 	if (!page.ok) throw page.error;
	 * 	handle(page.data.items);
	 * 	cursor = page.data.nextCursor ?? undefined;
	 * } while (cursor);
	 * ```
	 */
	async list(request: ListRequest = {}): Promise<StorageResult<ObjectPage>> {
		const parsed = listRequestSchema.safeParse(request);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid list request.', parsed.error));

		const { cursor, limit, prefix, visibility } = parsed.data;
		return await attempt(async () => {
			const output = await this.#client.send(
				new ListObjectsV2Command({
					Bucket: this.#config.bucket,
					MaxKeys: limit,
					Prefix: prefix ? `${visibility}/${prefix}/` : `${visibility}/`,
					...(cursor ? { ContinuationToken: cursor } : {}),
				})
			);

			const items = (output.Contents ?? []).flatMap(object =>
				object.Key ? [{ etag: stripQuotes(object.ETag), key: object.Key, lastModified: object.LastModified ?? null, size: object.Size ?? 0, visibility }] : []
			);
			return { items, nextCursor: output.IsTruncated ? (output.NextContinuationToken ?? null) : null };
		});
	}

	/* ------------------------------------------------------------------------ */
	/*                           Server-side read/write                         */
	/* ------------------------------------------------------------------------ */

	/**
	 * Writes bytes the server already holds to an exact key, overwriting any
	 * existing object. Meant for Trigger.dev tasks (page renders, figure images,
	 * reports); Next.js routes must keep using presigned uploads.
	 *
	 * @param request - The key, the bytes and their content type.
	 * @returns The written object, or a {@link StorageError}.
	 *
	 * @example
	 * ```ts
	 * const key = pageRenderKey({ workspaceId, documentId, page: 3 });
	 * if (!key.ok) return key;
	 * await storage.put({ key: key.data, body: png, contentType: 'image/png' });
	 * ```
	 */
	async put(request: PutRequest): Promise<StorageResult<ObjectReference>> {
		const parsed = putRequestSchema.safeParse(request);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid put request.', parsed.error));

		const { body, contentType, key } = parsed.data;
		const visibility = visibilityOf(key);
		return await attempt(async () => {
			await this.#client.send(
				new PutObjectCommand({
					Body: body,
					Bucket: this.#config.bucket,
					ContentLength: body.byteLength,
					ContentType: contentType,
					Key: key,
					...(visibility === 'public' && this.#config.publicReadAcl ? { ACL: 'public-read' } : {}),
				})
			);
			return { key, publicUrl: this.#publicUrl(key), visibility };
		});
	}

	/**
	 * Reads an object's bytes into memory, e.g. the source PDF for pdf.js.
	 * Only for Trigger.dev tasks; Next.js routes must never hold file bytes.
	 *
	 * @param key - The object's key.
	 * @returns The bytes and content type, a `not_found` error, or another {@link StorageError}.
	 */
	async get(key: string): Promise<StorageResult<ObjectContent>> {
		const parsed = keySchema.safeParse(key);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid key.', parsed.error));

		return await attempt(async () => {
			const output = await this.#client.send(new GetObjectCommand({ Bucket: this.#config.bucket, Key: parsed.data }));
			if (!output.Body) throw new Error('S3 returned an empty body.');
			const body = await output.Body.transformToByteArray();
			return { body, contentType: output.ContentType ?? null, key: parsed.data, size: body.byteLength };
		});
	}

	/* ------------------------------------------------------------------------ */
	/*                                Copy / move                               */
	/* ------------------------------------------------------------------------ */

	/**
	 * Copies an object to a new, generated key inside S3 (no bytes pass through
	 * the server). Content type and metadata are preserved. Objects up to 5 GB.
	 *
	 * @param request - The source key, and optionally the destination folder and visibility.
	 * @returns The new object, or a {@link StorageError}.
	 */
	async copy(request: CopyRequest): Promise<StorageResult<ObjectReference>> {
		const parsed = copyRequestSchema.safeParse(request);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid copy request.', parsed.error));

		return await attempt(() => this.#copy(parsed.data));
	}

	/**
	 * Moves an object to a new, generated key: a copy followed by deleting the
	 * source. If the source cannot be deleted, the copy is removed and the error
	 * is returned, leaving the bucket as it was.
	 *
	 * @param request - The source key, and optionally the destination folder and visibility.
	 * @returns The new object, or a {@link StorageError}.
	 *
	 * @example
	 * ```ts
	 * // Promote a temporary upload to its final, public location.
	 * const moved = await storage.move({ source: tmpKey, prefix: `users/${userId}/avatars`, visibility: 'public' });
	 * ```
	 */
	async move(request: CopyRequest): Promise<StorageResult<ObjectReference>> {
		const parsed = copyRequestSchema.safeParse(request);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid move request.', parsed.error));

		const copied = await attempt(() => this.#copy(parsed.data));
		if (!copied.ok) return copied;

		const removed = await attempt(() => this.#client.send(new DeleteObjectCommand({ Bucket: this.#config.bucket, Key: parsed.data.source })));
		if (removed.ok) return copied;

		await attempt(() => this.#client.send(new DeleteObjectCommand({ Bucket: this.#config.bucket, Key: copied.data.key })));
		return removed;
	}

	/* ------------------------------------------------------------------------ */
	/*                                 Deletion                                 */
	/* ------------------------------------------------------------------------ */

	/**
	 * Deletes one object. Deleting a missing key succeeds (S3 deletes are idempotent).
	 *
	 * @param key - The object's key.
	 * @returns The deleted key, or a {@link StorageError}.
	 */
	async delete(key: string): Promise<StorageResult<{ readonly key: string }>> {
		const parsed = keySchema.safeParse(key);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid key.', parsed.error));

		return await attempt(async () => {
			await this.#client.send(new DeleteObjectCommand({ Bucket: this.#config.bucket, Key: parsed.data }));
			return { key: parsed.data };
		});
	}

	/**
	 * Deletes up to 1000 objects in a single request. Keys S3 refuses to delete
	 * are reported individually instead of failing the whole call.
	 *
	 * @param keys - The keys to delete; duplicates are ignored.
	 * @returns The deleted and failed keys, or a {@link StorageError}.
	 */
	async deleteMany(keys: readonly string[]): Promise<StorageResult<DeleteReport>> {
		const parsed = keysSchema.safeParse(keys);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid keys.', parsed.error));

		return await attempt(() => this.#deleteKeys(parsed.data));
	}

	/**
	 * Deletes every object under a folder, listing and deleting in batches of
	 * 1000. Keys S3 refuses to delete are reported instead of failing the call.
	 * A whole visibility root (`private/`, `public/`) cannot be deleted.
	 *
	 * @param prefix - The folder, e.g. `private/workspaces/1/documents/2/tmp/`; a trailing `/` is added when missing.
	 * @returns The deleted and failed keys, or a {@link StorageError}.
	 *
	 * @example
	 * ```ts
	 * const tmp = documentTmpPrefix({ workspaceId, documentId });
	 * if (tmp.ok) await storage.deleteByPrefix(tmp.data);
	 * ```
	 */
	async deleteByPrefix(prefix: string): Promise<StorageResult<DeleteReport>> {
		const parsed = keyPrefixSchema.safeParse(prefix);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid prefix.', parsed.error));

		return await attempt(async () => {
			const deleted: string[] = [];
			const failed: DeleteFailure[] = [];
			let cursor: string | undefined;

			do {
				const page = await this.#client.send(
					new ListObjectsV2Command({ Bucket: this.#config.bucket, MaxKeys: MAX_DELETE_BATCH, Prefix: parsed.data, ...(cursor ? { ContinuationToken: cursor } : {}) })
				);
				const keys = (page.Contents ?? []).flatMap(object => (object.Key ? [object.Key] : []));
				if (keys.length > 0) {
					const report = await this.#deleteKeys(keys);
					deleted.push(...report.deleted);
					failed.push(...report.failed);
				}
				cursor = page.IsTruncated ? page.NextContinuationToken : undefined;
			} while (cursor);

			return { deleted, failed };
		});
	}

	/* ------------------------------------------------------------------------ */
	/*                                  Helpers                                 */
	/* ------------------------------------------------------------------------ */

	/** Checks an upload against the configured limits, which a request can only narrow. */
	#uploadIssues(upload: ParsedUpload): string[] {
		const defaults = this.#config.uploads;
		const issues: string[] = [];

		if (!matchesAny(upload.contentType, defaults.allowedContentTypes) || (upload.allowedContentTypes && !matchesAny(upload.contentType, upload.allowedContentTypes))) {
			issues.push(`contentType: "${upload.contentType}" is not an allowed content type.`);
		}

		const maxSize = Math.min(defaults.maxSize, upload.maxSize ?? Number.POSITIVE_INFINITY);
		if (upload.size > maxSize) issues.push(`size: The file must not exceed ${maxSize} bytes.`);

		return issues;
	}

	async #signUpload(upload: ParsedUpload): Promise<PresignedUpload> {
		const key = buildKey(upload.visibility, upload.prefix, extensionOf(upload.filename));
		const expiresIn = upload.expiresIn ?? this.#config.uploads.expiresIn;
		const command = new PutObjectCommand({
			Bucket: this.#config.bucket,
			ContentLength: upload.size,
			ContentType: upload.contentType,
			Key: key,
			...(upload.visibility === 'public' && this.#config.publicReadAcl ? { ACL: 'public-read' } : {}),
			...(upload.metadata ? { Metadata: { ...upload.metadata } } : {}),
		});
		// The presigner leaves `Content-Type` unsigned by default; signing it and `Content-Length` makes S3 enforce both. ACL and metadata go in the query string.
		const url = await getSignedUrl(this.#uploadSigner, command, { expiresIn, signableHeaders: new Set(['content-length', 'content-type']) });
		return {
			contentType: upload.contentType,
			expiresAt: expiresAt(expiresIn),
			headers: { 'Content-Type': upload.contentType },
			key,
			method: 'PUT',
			publicUrl: this.#publicUrl(key),
			size: upload.size,
			url,
			visibility: upload.visibility,
		};
	}

	async #signDownload(download: ParsedDownload): Promise<PresignedDownload> {
		const expiresIn = download.expiresIn ?? this.#config.downloads.expiresIn;
		const disposition = contentDisposition(download.disposition, download.filename);
		const command = new GetObjectCommand({ Bucket: this.#config.bucket, Key: download.key, ...(disposition ? { ResponseContentDisposition: disposition } : {}) });

		return { expiresAt: expiresAt(expiresIn), key: download.key, url: await getSignedUrl(this.#client, command, { expiresIn }) };
	}

	async #copy(request: ParsedCopy): Promise<ObjectReference> {
		const visibility = request.visibility ?? visibilityOf(request.source);
		const key = buildKey(visibility, request.prefix ?? folderOf(request.source), extensionOf(request.source));
		const acl = this.#config.publicReadAcl ? (visibility === 'public' ? 'public-read' : 'private') : undefined;

		await this.#client.send(
			new CopyObjectCommand({
				Bucket: this.#config.bucket,
				CopySource: encodeKey(`${this.#config.bucket}/${request.source}`),
				Key: key,
				MetadataDirective: 'COPY',
				...(acl ? { ACL: acl } : {}),
			})
		);
		return { key, publicUrl: this.#publicUrl(key), visibility };
	}

	/** Deletes up to 1000 keys in one `DeleteObjects` request. */
	async #deleteKeys(keys: readonly string[]): Promise<DeleteReport> {
		const output = await this.#client.send(new DeleteObjectsCommand({ Bucket: this.#config.bucket, Delete: { Objects: keys.map(Key => ({ Key })), Quiet: false } }));
		return {
			deleted: (output.Deleted ?? []).flatMap(entry => (entry.Key ? [entry.Key] : [])),
			failed: (output.Errors ?? []).flatMap(entry => (entry.Key ? [{ code: entry.Code ?? 'Unknown', key: entry.Key, message: entry.Message ?? '' }] : [])),
		};
	}

	/** The permanent URL of a `public/` key; `null` for private keys. */
	#publicUrl(key: string): string | null {
		if (visibilityOf(key) !== 'public') return null;
		const { bucket, publicBaseUrl, region } = this.#config;
		return `${publicBaseUrl ?? `https://${bucket}.s3.${region}.amazonaws.com`}/${encodeKey(key)}`;
	}
}

/** Runs an AWS call, converting any thrown exception into a returned {@link StorageError}. */
async function attempt<T>(operation: () => Promise<T>): Promise<StorageResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(awsError(thrown instanceof Error ? thrown : new Error('Unexpected storage failure.', { cause: thrown })));
	}
}

function awsError(cause: Error): StorageError {
	const statusCode = (cause as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode ?? null;
	const code = S3_ERROR_CODES[cause.name] ?? (statusCode === 404 ? 'not_found' : statusCode === 403 ? 'unauthorized' : 'transport_error');
	return new StorageError(code, cause.message || cause.name, { cause, statusCode });
}

function unexpectedError(code: StorageErrorCode, cause: Error): StorageError {
	return new StorageError(code, cause.message || 'Unexpected storage failure.', { cause });
}

/** `<visibility>/<prefix>/<uuid>.<ext>`. */
function buildKey(visibility: Visibility, prefix: string | undefined, extension: string | null): string {
	return [visibility, prefix, `${crypto.randomUUID()}${extension ? `.${extension}` : ''}`].filter(Boolean).join('/');
}

/** The lower-cased extension of a file name or key, or `null` when it has none or it is unusual. */
function extensionOf(name: string): string | null {
	const base = name.slice(name.lastIndexOf('/') + 1);
	const dot = base.lastIndexOf('.');
	if (dot <= 0) return null;
	const extension = base.slice(dot + 1).toLowerCase();
	return /^[a-z0-9]{1,16}$/.test(extension) ? extension : null;
}

/** The folder of a key without its visibility root, e.g. `users/1` for `private/users/1/x.pdf`. */
function folderOf(key: string): string | undefined {
	return key.split('/').slice(1, -1).join('/') || undefined;
}

function visibilityOf(key: string): Visibility {
	return key.startsWith('public/') ? 'public' : 'private';
}

function matchesAny(contentType: string, patterns: readonly string[]): boolean {
	return patterns.some(pattern => pattern === '*/*' || pattern === contentType || (pattern.endsWith('/*') && contentType.startsWith(pattern.slice(0, -1))));
}

/** Builds a `Content-Disposition` value with an ASCII fallback and an RFC 5987 UTF-8 name. */
function contentDisposition(type: 'inline' | 'attachment' | undefined, filename: string | undefined): string | undefined {
	if (!filename) return type;
	const fallback = filename.replace(/[^\x20-\x7E]|["\\]/g, '_');
	const encoded = encodeURIComponent(filename).replace(/['()*]/g, char => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
	return `${type ?? 'attachment'}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

/** URL-encodes every path segment, keeping the `/` separators. */
function encodeKey(key: string): string {
	return key.split('/').map(encodeURIComponent).join('/');
}

function stripQuotes(etag: string | undefined): string | null {
	return etag ? etag.replaceAll('"', '') : null;
}

function expiresAt(seconds: number): Date {
	return new Date(Date.now() + seconds * 1000);
}
