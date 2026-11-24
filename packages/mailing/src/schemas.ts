/**
 * Zod schemas that validate every input accepted by the {@link Mailer}.
 * The public types in `types.ts` are inferred from these schemas.
 *
 * @module
 */

import { z } from 'zod';

/** Maximum number of `to` recipients per email. */
const MAX_RECIPIENTS = 50;

/** Maximum number of emails per batch request. */
const MAX_BATCH_SIZE = 100;

/** Maximum combined size of the attachments of one email, in bytes (40 MB). */
const MAX_ATTACHMENTS_BYTES = 40 * 1024 * 1024;

/** Header values and display names must not contain line breaks (header injection). */
const NO_LINE_BREAKS = /^[^\r\n]*$/;

/** Matches `Display Name <local@domain.tld>`, capturing the name and the address. */
const FORMATTED_ADDRESS = /^(.*?)\s*<([^<>]+)>$/;

/* -------------------------------------------------------------------------- */
/*                                  Addresses                                 */
/* -------------------------------------------------------------------------- */

/** A structured mailbox: an email address with an optional display name. */
export const mailboxSchema = z.object({
	/** The email address, e.g. `jane@example.com`. */
	email: z.email({ error: 'Invalid email address.' }),
	/** Optional display name shown by mail clients, e.g. `Jane Doe`. */
	name: z.string().trim().regex(NO_LINE_BREAKS, { error: 'Display names must not contain line breaks.' }).optional(),
});

/**
 * A single address: `'jane@example.com'`, `'Jane Doe <jane@example.com>'` or
 * `{ email: 'jane@example.com', name: 'Jane Doe' }`. Parsed into an RFC 5322 string.
 */
export const addressSchema = z
	.union([z.string().trim().transform(parseAddressString), mailboxSchema])
	.pipe(mailboxSchema)
	.transform(formatAddress);

/** One address or a list of addresses. Parsed into a list of RFC 5322 strings. */
export const addressListSchema = z.union([addressSchema, z.array(addressSchema).readonly()]).transform(toList);

/** The primary recipients: between 1 and 50 addresses. */
const recipientsSchema = addressListSchema
	.refine(list => list.length > 0, { error: 'At least one recipient is required.' })
	.refine(list => list.length <= MAX_RECIPIENTS, { error: `At most ${MAX_RECIPIENTS} recipients are allowed.` });

/* -------------------------------------------------------------------------- */
/*                                  Metadata                                  */
/* -------------------------------------------------------------------------- */

/** Custom headers, keyed by header name. */
export const headersSchema = z.record(z.string().regex(/^[!-9;-~]+$/, { error: 'Invalid header name.' }), z.string().regex(NO_LINE_BREAKS, { error: 'Header values must not contain line breaks.' }));

const tagPartSchema = z.string().regex(/^[A-Za-z0-9_-]{1,256}$/, {
	error: 'Tags may only contain ASCII letters, digits, "_" and "-" (max 256 characters).',
});

/** A key/value label attached to an email, useful for analytics and webhooks. */
export const tagSchema = z.object({
	/** The tag name. */
	name: tagPartSchema,
	/** The tag value. */
	value: tagPartSchema,
});

/** A list of tags. */
export const tagsSchema = z.array(tagSchema).readonly();

/**
 * Importance hint for mail clients, sent as the `X-Priority`, `X-MSMail-Priority`
 * and `Importance` headers.
 */
export const prioritySchema = z.enum(['high', 'normal', 'low']);

/** A provider-hosted template and the variables used to render it. */
export const templateSchema = z.object({
	/** The template identifier (or alias) registered in Resend. */
	id: z.string().trim().min(1, { error: 'The template id must not be empty.' }),
	/** Values interpolated into the template. */
	variables: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
});

/* -------------------------------------------------------------------------- */
/*                                 Attachments                                */
/* -------------------------------------------------------------------------- */

/**
 * Raw attachment data. A `string` must be **base64 encoded**; binary values
 * (`Uint8Array`, `Buffer`, `ArrayBuffer`) are encoded by the Resend SDK.
 */
export const attachmentContentSchema = z.union([z.string().min(1), z.instanceof(Uint8Array), z.instanceof(ArrayBuffer)]);

const attachmentMetadataShape = {
	/**
	 * Content ID used to embed the attachment in the HTML body.
	 * Reference it with the `cid:` prefix, e.g. `<img src="cid:logo">`.
	 */
	contentId: z.string().trim().min(1).optional(),
	/** MIME type, e.g. `application/pdf`. Derived from the filename when omitted. */
	contentType: z.string().trim().min(1).optional(),
};

/** An attachment whose data is provided directly. */
export const contentAttachmentSchema = z.object({
	...attachmentMetadataShape,
	/** The attachment data. */
	content: attachmentContentSchema,
	/** File name shown to the recipient, including its extension. */
	filename: z.string().trim().min(1, { error: 'Attachments with "content" need a filename.' }),
	path: z.never().optional(),
});

/** An attachment that Resend downloads from a public URL. */
export const remoteAttachmentSchema = z.object({
	...attachmentMetadataShape,
	content: z.never().optional(),
	/** File name shown to the recipient. Derived from the URL when omitted. */
	filename: z.string().trim().min(1).optional(),
	/** Public `http(s)` URL where the file is hosted. */
	path: z.url({ error: 'Attachment "path" must be an http(s) URL.', protocol: /^https?$/ }),
});

/** A file attached to an email, provided either inline or by URL. */
export const attachmentSchema = z.union([contentAttachmentSchema, remoteAttachmentSchema]);

/** The attachments of one email, at most 40 MB in total. */
const attachmentsSchema = z
	.array(attachmentSchema)
	.readonly()
	.refine(attachments => totalBytes(attachments) <= MAX_ATTACHMENTS_BYTES, { error: 'Attachments must not exceed 40 MB in total.' });

/* -------------------------------------------------------------------------- */
/*                                   Emails                                   */
/* -------------------------------------------------------------------------- */

const subjectSchema = z.string().trim().min(1, { error: 'The subject must not be empty.' }).regex(NO_LINE_BREAKS, { error: 'The subject must not contain line breaks.' });

const idempotencyKeySchema = z.string().trim().min(1).max(256, { error: 'The idempotency key must not exceed 256 characters.' });

/** Fields shared by every kind of email. */
const envelopeShape = {
	/** Blind carbon copy recipients, hidden from every other recipient. */
	bcc: addressListSchema.optional(),
	/** Carbon copy recipients, visible to every recipient. */
	cc: addressListSchema.optional(),
	/** The sender. Falls back to the mailer's default sender when omitted. */
	from: addressSchema.optional(),
	/** Custom headers. They override default and priority headers with the same name. */
	headers: headersSchema.optional(),
	/** Importance hint for mail clients. */
	priority: prioritySchema.optional(),
	/** Where replies are sent. Falls back to the mailer's default reply-to when omitted. */
	replyTo: addressListSchema.optional(),
	/** Tags merged with the default tags; a message tag wins over a default tag with the same name. */
	tags: tagsSchema.optional(),
	/** Primary recipients (between 1 and 50). */
	to: recipientsSchema,
	/** Subscription topic the email belongs to, used by Resend to honor unsubscribes. */
	topicId: z.string().trim().min(1).optional(),
};

/** Fields of an email whose body is written inline. */
const contentShape = {
	...envelopeShape,
	/** The HTML version of the message. */
	html: z.string().min(1).optional(),
	/** The subject line. */
	subject: subjectSchema,
	template: z.never().optional(),
	/** The plain-text version of the message, shown by clients that do not render HTML. */
	text: z.string().min(1).optional(),
};

/** Fields of an email rendered from a Resend template. */
const templateShape = {
	...envelopeShape,
	html: z.never().optional(),
	/** The subject line. Overrides the template's subject when provided. */
	subject: subjectSchema.optional(),
	/** The template to render. */
	template: templateSchema,
	text: z.never().optional(),
};

/** Fields only available when sending a single email. */
const deliveryShape = {
	/** Files attached to the email (max 40 MB in total). */
	attachments: attachmentsSchema.optional(),
	/** Unique key (max 256 characters) that prevents the email from being sent twice on retries. */
	idempotencyKey: idempotencyKeySchema.optional(),
	/**
	 * Schedules the email for later delivery: a `Date`, an ISO 8601 string or a
	 * natural-language expression supported by Resend (e.g. `'in 1 hour'`).
	 */
	scheduledAt: z
		.union([z.date({ error: 'Invalid date.' }), z.string().trim().min(1)])
		.transform(value => (typeof value === 'string' ? value : value.toISOString()))
		.optional(),
};

const bodyRequired = { error: 'The email needs an "html" or "text" body.', path: ['html'] };

/** An email accepted by `Mailer.send`. */
export const emailSchema = z.union([z.object({ ...contentShape, ...deliveryShape }).refine(hasBody, bodyRequired), z.object({ ...templateShape, ...deliveryShape })]);

/** An email accepted by `Mailer.sendBatch`: no attachments, scheduling or idempotency key. */
export const batchEmailSchema = z.union([z.object(contentShape).refine(hasBody, bodyRequired), z.object(templateShape)]);

/** The emails of a batch: between 1 and 100. */
export const batchSchema = z
	.array(batchEmailSchema)
	.min(1, { error: 'The batch must contain at least one email.' })
	.max(MAX_BATCH_SIZE, { error: `The batch accepts at most ${MAX_BATCH_SIZE} emails.` })
	.readonly();

/** Options for `Mailer.sendBatch`. */
export const batchOptionsSchema = z.object({
	/** Unique key (max 256 characters) that prevents the batch from being sent twice. */
	idempotencyKey: idempotencyKeySchema.optional(),
	/**
	 * How Resend validates the batch:
	 * - `strict` (default): the whole batch fails if any email is invalid.
	 * - `permissive`: valid emails are sent and invalid ones are reported.
	 */
	validation: z.enum(['strict', 'permissive']).default('strict'),
});

/** The id of an email returned by Resend. */
export const emailIdSchema = z.string().trim().min(1, { error: 'The email id must not be empty.' });

/* -------------------------------------------------------------------------- */
/*                                Configuration                               */
/* -------------------------------------------------------------------------- */

/** Values applied to every email unless the email overrides them. */
export const mailerDefaultsSchema = z.object({
	/** Default sender, e.g. `'Paperly <no-reply@paperly.app>'`. */
	from: addressSchema.optional(),
	/** Headers added to every email. */
	headers: headersSchema.optional(),
	/** Default reply-to addresses. */
	replyTo: addressListSchema.optional(),
	/** Tags added to every email. */
	tags: tagsSchema.optional(),
});

/** Options for `Mailer.create`. */
export const mailerConfigSchema = z.object({
	/** The Resend API key (`re_...`). */
	apiKey: z.string({ error: 'A Resend API key is required.' }).trim().min(1, { error: 'A Resend API key is required.' }),
	/** Values applied to every email. */
	defaults: mailerDefaultsSchema.optional(),
});

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

/** Splits `Name <email>` strings; anything else is treated as a bare address. */
function parseAddressString(value: string): z.input<typeof mailboxSchema> {
	const match = FORMATTED_ADDRESS.exec(value);
	if (!match) return { email: value };

	const [, rawName = '', email = ''] = match;
	const name = rawName
		.replace(/^"(.*)"$/, '$1')
		.replaceAll('\\"', '"')
		.replaceAll('\\\\', '\\');
	return name ? { email: email.trim(), name } : { email: email.trim() };
}

/** Formats a mailbox as `"Name" <email>`, quoting and escaping the display name. */
function formatAddress({ email, name }: z.output<typeof mailboxSchema>): string {
	if (!name) return email;
	return `"${name.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}" <${email}>`;
}

function toList(value: string | readonly string[]): readonly string[] {
	return typeof value === 'string' ? [value] : value;
}

function hasBody(email: { readonly html?: string; readonly text?: string }): boolean {
	return email.html !== undefined || email.text !== undefined;
}

/** Sums the decoded size of inline attachments; base64 strings are measured after decoding. */
function totalBytes(attachments: readonly z.output<typeof attachmentSchema>[]): number {
	return attachments.reduce((total, { content }) => {
		if (content === undefined) return total;
		if (typeof content !== 'string') return total + content.byteLength;

		const padding = content.endsWith('==') ? 2 : content.endsWith('=') ? 1 : 0;
		return total + Math.floor((content.length * 3) / 4) - padding;
	}, 0);
}
