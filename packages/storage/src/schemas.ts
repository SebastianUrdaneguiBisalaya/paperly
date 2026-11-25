/**
 * Zod schemas that validate every input accepted by the {@link Storage} service.
 * The public types in `types.ts` are inferred from these schemas.
 *
 * @module
 */

import { z } from 'zod';

/** Longest validity S3 accepts for a presigned URL or POST policy: 7 days, in seconds. */
export const MAX_EXPIRES_IN = 7 * 24 * 60 * 60;

/** Largest object a single presigned POST can upload: 5 GB. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024;

/** Maximum number of uploads or downloads signed in one call. */
export const MAX_SIGN_BATCH = 100;

/** Maximum number of keys deleted in one request (S3 `DeleteObjects` limit). */
export const MAX_DELETE_BATCH = 1000;

/** Maximum combined size of user-defined metadata, in bytes (S3 limit). */
const MAX_METADATA_BYTES = 2048;

/** Content types accepted for uploads when the configuration does not override them. */
export const DEFAULT_ALLOWED_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'] as const;

/** Upload size limit when the configuration does not override it: 10 MB. */
export const DEFAULT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Validity of an upload policy when not overridden: 5 minutes. */
export const DEFAULT_UPLOAD_EXPIRES_IN = 5 * 60;

/** Validity of a download URL when not overridden: 15 minutes. */
export const DEFAULT_DOWNLOAD_EXPIRES_IN = 15 * 60;

/** One path segment: URL-safe characters only, never `.` or `..`. */
const SEGMENT = /^(?!\.{1,2}$)[A-Za-z0-9_.-]+$/;

/** A `type/subtype` MIME type without parameters. */
const CONTENT_TYPE = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;

/** A MIME type or a wildcard pattern such as `image/*` or `*\/*`. */
const CONTENT_TYPE_PATTERN = /^(\*\/\*|[a-z0-9][a-z0-9!#$&^_.+-]*\/(\*|[a-z0-9][a-z0-9!#$&^_.+-]*))$/;

/** Printable ASCII; S3 metadata travels as HTTP headers. */
const PRINTABLE_ASCII = /^[\x20-\x7E]*$/;

/** S3 bucket naming rules (3-63 lowercase letters, digits, dots and hyphens). */
const BUCKET_NAME = /^(?!xn--)(?!.*\.\.)[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;

/* -------------------------------------------------------------------------- */
/*                                Keys and paths                              */
/* -------------------------------------------------------------------------- */

/**
 * Who can read an uploaded file:
 *
 * - `private` (default): only through presigned download URLs.
 * - `public`: anyone with its public URL.
 *
 * The visibility is encoded as the first segment of the key (`private/...` or
 * `public/...`), so a bucket policy can grant public reads on `public/*` only.
 */
export const visibilitySchema = z.enum(['private', 'public']);

/** The visibilities, which are also the key roots. */
export const VISIBILITIES = visibilitySchema.options;

/**
 * A folder inside a visibility root, e.g. `users/123/documents`. Segments are
 * separated by `/` and may only contain letters, digits, `_`, `.` and `-`.
 */
export const prefixSchema = z
	.string()
	.trim()
	.min(1, { error: 'The prefix must not be empty.' })
	.max(512, { error: 'The prefix must not exceed 512 characters.' })
	.refine(prefix => prefix.split('/').every(segment => SEGMENT.test(segment)), {
		error: 'The prefix must be "/"-separated segments of letters, digits, "_", "." or "-", without leading or trailing slashes.',
	});

/** The key of a stored object, as returned by the service, e.g. `private/users/123/<uuid>.pdf`. */
export const keySchema = z
	.string()
	.trim()
	.min(1, { error: 'The key must not be empty.' })
	.max(1024, { error: 'The key must not exceed 1024 characters.' })
	.refine(
		key => {
			const [root, ...rest] = key.split('/');
			return (VISIBILITIES as readonly string[]).includes(root ?? '') && rest.length > 0 && rest.every(segment => SEGMENT.test(segment));
		},
		{ error: 'The key must start with "private/" or "public/" and contain only safe path segments.' }
	);

/**
 * A folder of keys to delete as a whole, e.g. `private/workspaces/1/documents/2/tmp/`.
 * It must start with a visibility root and contain at least one more segment,
 * so a whole root can never be deleted. A trailing `/` is added when missing,
 * so `.../tmp` never matches `.../tmp-old/...`.
 */
export const keyPrefixSchema = z
	.string()
	.trim()
	.max(1024, { error: 'The prefix must not exceed 1024 characters.' })
	.transform(prefix => (prefix.endsWith('/') ? prefix : `${prefix}/`))
	.refine(
		prefix => {
			const [root, ...rest] = prefix.slice(0, -1).split('/');
			return (VISIBILITIES as readonly string[]).includes(root ?? '') && rest.length > 0 && rest.every(segment => SEGMENT.test(segment));
		},
		{ error: 'The prefix must start with "private/" or "public/", contain at least one more folder and only safe path segments.' }
	);

/** An identifier used as one key segment, e.g. a workspace or document id. */
export const idSegmentSchema = z
	.string()
	.trim()
	.min(1, { error: 'The id must not be empty.' })
	.max(128, { error: 'The id must not exceed 128 characters.' })
	.regex(SEGMENT, { error: 'The id may only contain letters, digits, "_", "." or "-".' });

/** One or more keys to delete: between 1 and 1000, duplicates removed. */
export const keysSchema = z
	.array(keySchema)
	.min(1, { error: 'At least one key is required.' })
	.max(MAX_DELETE_BATCH, { error: `At most ${MAX_DELETE_BATCH} keys are allowed.` })
	.readonly()
	.transform(keys => [...new Set(keys)]);

/* -------------------------------------------------------------------------- */
/*                                  Metadata                                  */
/* -------------------------------------------------------------------------- */

/** A MIME type such as `application/pdf`. Lower-cased; parameters are not allowed. */
export const contentTypeSchema = z.string().trim().toLowerCase().regex(CONTENT_TYPE, { error: 'Invalid content type; expected "type/subtype" without parameters.' });

/** A MIME type or wildcard (`image/*`, `*\/*`) that uploads are matched against. */
export const contentTypePatternSchema = z.string().trim().toLowerCase().regex(CONTENT_TYPE_PATTERN, { error: 'Invalid content type pattern; expected "type/subtype", "type/*" or "*/*".' });

/** Seconds a presigned upload or download stays valid (1 second to 7 days). */
export const expiresInSchema = z
	.number()
	.int({ error: 'The expiration must be a whole number of seconds.' })
	.min(1, { error: 'The expiration must be at least 1 second.' })
	.max(MAX_EXPIRES_IN, { error: 'The expiration must not exceed 7 days (604800 seconds).' });

/** A size in bytes accepted by a single presigned POST (1 byte to 5 GB). */
const byteSizeSchema = z
	.number()
	.int({ error: 'Sizes must be whole numbers of bytes.' })
	.min(1, { error: 'Sizes must be at least 1 byte.' })
	.max(MAX_UPLOAD_BYTES, { error: 'Sizes must not exceed 5 GB.' });

/** The original file name, used only to derive the key's extension. */
const filenameSchema = z
	.string()
	.trim()
	.min(1, { error: 'The filename must not be empty.' })
	.max(255, { error: 'The filename must not exceed 255 characters.' })
	.regex(/^[^\p{Cc}]*$/u, { error: 'The filename must not contain control characters.' });

/**
 * User-defined metadata stored with the object (`x-amz-meta-*`). Keys are
 * lower-case letters, digits and `-`; values are printable ASCII; 2 KB in total.
 */
export const metadataSchema = z
	.record(
		z.string().regex(/^[a-z0-9-]{1,64}$/, { error: 'Metadata keys may only contain lower-case letters, digits and "-" (max 64 characters).' }),
		z.string().regex(PRINTABLE_ASCII, { error: 'Metadata values must be printable ASCII.' })
	)
	.refine(metadata => Object.entries(metadata).reduce((total, [key, value]) => total + key.length + value.length, 0) <= MAX_METADATA_BYTES, {
		error: 'Metadata must not exceed 2 KB in total.',
	});

/* -------------------------------------------------------------------------- */
/*                                   Uploads                                  */
/* -------------------------------------------------------------------------- */

const allowedContentTypesSchema = z.array(contentTypePatternSchema).min(1, { error: 'At least one content type must be allowed.' }).readonly();

/**
 * A request to sign one browser upload. The service generates the key
 * (`<visibility>/<prefix>/<uuid>.<ext>`) and S3 enforces the declared content
 * type and exact size.
 */
export const uploadRequestSchema = z.object({
	/**
	 * Content types accepted for this upload. Narrows the configured list: the
	 * file's type must match both.
	 */
	allowedContentTypes: allowedContentTypesSchema.optional(),
	/** The file's MIME type, e.g. `image/png`. The client must send exactly this `Content-Type`. */
	contentType: contentTypeSchema,
	/** Seconds the upload policy stays valid. Defaults to the configured value. */
	expiresIn: expiresInSchema.optional(),
	/** The original file name; only its extension is kept in the key. */
	filename: filenameSchema,
	/** Size limit for this upload in bytes. Narrows the configured limit: the smaller one wins. */
	maxSize: byteSizeSchema.optional(),
	/** User-defined metadata stored with the object. */
	metadata: metadataSchema.optional(),
	/** Folder inside the visibility root, e.g. `users/123/avatars`. */
	prefix: prefixSchema.optional(),
	/** The exact file size in bytes. S3 rejects uploads of any other size. */
	size: byteSizeSchema,
	/** Whether the file will be publicly readable. Defaults to `private`. */
	visibility: visibilitySchema.default('private'),
});

/** Between 1 and 100 upload requests signed together. */
export const uploadBatchSchema = z
	.array(uploadRequestSchema)
	.min(1, { error: 'At least one upload is required.' })
	.max(MAX_SIGN_BATCH, { error: `At most ${MAX_SIGN_BATCH} uploads can be signed at once.` })
	.readonly();

/* -------------------------------------------------------------------------- */
/*                                  Downloads                                 */
/* -------------------------------------------------------------------------- */

/** A request to sign a temporary download URL for one object. */
export const downloadRequestSchema = z.object({
	/**
	 * How browsers handle the file: `inline` shows it, `attachment` downloads it.
	 * Omitted: S3's stored value (usually none, i.e. inline).
	 */
	disposition: z.enum(['inline', 'attachment']).optional(),
	/** Seconds the URL stays valid. Defaults to the configured value. */
	expiresIn: expiresInSchema.optional(),
	/** File name suggested to the browser. Implies `attachment` when no disposition is given. */
	filename: filenameSchema.optional(),
	/** The object to download. */
	key: keySchema,
});

/** Between 1 and 100 download requests signed together. */
export const downloadBatchSchema = z
	.array(downloadRequestSchema)
	.min(1, { error: 'At least one download is required.' })
	.max(MAX_SIGN_BATCH, { error: `At most ${MAX_SIGN_BATCH} downloads can be signed at once.` })
	.readonly();

/* -------------------------------------------------------------------------- */
/*                               Listing and copy                             */
/* -------------------------------------------------------------------------- */

/** A request to list the objects under a folder, one page at a time. */
export const listRequestSchema = z.object({
	/** The `nextCursor` of the previous page. */
	cursor: z.string().min(1).optional(),
	/** Maximum number of objects per page (1-1000). Defaults to 100. */
	limit: z.number().int().min(1).max(1000, { error: 'The limit must not exceed 1000.' }).default(100),
	/** Folder inside the visibility root. Omitted: the whole root. */
	prefix: prefixSchema.optional(),
	/** The visibility root to list. Defaults to `private`. */
	visibility: visibilitySchema.default('private'),
});

/**
 * A server-side copy (or move) of an object to a new, generated key. The
 * extension, content type and metadata are preserved.
 */
export const copyRequestSchema = z.object({
	/** Destination folder. Omitted: the source's folder. */
	prefix: prefixSchema.optional(),
	/** The object to copy. */
	source: keySchema,
	/** Destination visibility. Omitted: the source's visibility. */
	visibility: visibilitySchema.optional(),
});

/* -------------------------------------------------------------------------- */
/*                              Server-side writes                            */
/* -------------------------------------------------------------------------- */

/**
 * A server-side write of bytes the server already holds (e.g. a rendered page
 * or a generated report). The key is written as given, so retries overwrite.
 */
export const putRequestSchema = z.object({
	/** The object's bytes. Sent with an explicit `ContentLength`. */
	body: z
		.custom<Uint8Array>(value => value instanceof Uint8Array, { error: 'The body must be a Uint8Array.' })
		.refine(body => body.byteLength <= MAX_UPLOAD_BYTES, { error: 'The body must not exceed 5 GB.' }),
	/** The object's MIME type, e.g. `image/png`. */
	contentType: contentTypeSchema,
	/** The exact key to write, usually built with the key builder. */
	key: keySchema,
});

/* -------------------------------------------------------------------------- */
/*                                Configuration                               */
/* -------------------------------------------------------------------------- */

/** Static AWS credentials. Omit them to use the default provider chain (IAM role, env, profile). */
export const credentialsSchema = z.object({
	accessKeyId: z.string().trim().min(1, { error: 'The access key id must not be empty.' }),
	secretAccessKey: z.string().trim().min(1, { error: 'The secret access key must not be empty.' }),
	sessionToken: z.string().trim().min(1).optional(),
});

/** Limits applied to every upload; each request can only narrow them. */
export const uploadDefaultsSchema = z.object({
	/** Accepted content types; supports `type/*` wildcards. */
	allowedContentTypes: allowedContentTypesSchema.default(DEFAULT_ALLOWED_CONTENT_TYPES),
	/** Seconds an upload policy stays valid. */
	expiresIn: expiresInSchema.default(DEFAULT_UPLOAD_EXPIRES_IN),
	/** Largest accepted file, in bytes. */
	maxSize: byteSizeSchema.default(DEFAULT_MAX_UPLOAD_BYTES),
});

/** Defaults applied to every download URL. */
export const downloadDefaultsSchema = z.object({
	/** Seconds a download URL stays valid. */
	expiresIn: expiresInSchema.default(DEFAULT_DOWNLOAD_EXPIRES_IN),
});

/** Options for `Storage.create`. */
export const storageConfigSchema = z.object({
	/** The S3 bucket name. */
	bucket: z.string({ error: 'An S3 bucket is required.' }).trim().regex(BUCKET_NAME, { error: 'Invalid S3 bucket name.' }),
	/** Static credentials. Omitted: the AWS default credential provider chain. */
	credentials: credentialsSchema.optional(),
	/** Defaults applied to every download URL. */
	downloads: downloadDefaultsSchema.prefault({}),
	/**
	 * Base URL of public objects, e.g. a CloudFront distribution
	 * (`https://cdn.paperly.app`). Defaults to the bucket's S3 URL.
	 */
	publicBaseUrl: z
		.url({ error: 'The public base URL must be an https URL.', protocol: /^https$/ })
		.transform(url => url.replace(/\/+$/, ''))
		.optional(),
	/**
	 * Also send `acl: public-read` on public uploads and copies. Only needed when
	 * the bucket uses ACLs instead of a bucket policy on `public/*`; requires
	 * ACLs to be enabled (Object Ownership other than "Bucket owner enforced").
	 */
	publicReadAcl: z.boolean().default(false),
	/** The AWS region of the bucket, e.g. `us-east-1`. */
	region: z
		.string({ error: 'An AWS region is required.' })
		.trim()
		.regex(/^[a-z]{2}(-[a-z]+)+-\d$/, { error: 'Invalid AWS region.' }),
	/** Limits applied to every upload. */
	uploads: uploadDefaultsSchema.prefault({}),
});
