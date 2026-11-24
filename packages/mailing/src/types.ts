/**
 * Public types of the `@paperly/mailing` package. Input types are inferred from
 * the Zod schemas, so the types and the runtime validation never drift apart.
 *
 * @module
 */

import type { z } from 'zod';
import type { MailingError } from './errors';
import type {
	addressListSchema,
	addressSchema,
	attachmentContentSchema,
	attachmentSchema,
	batchEmailSchema,
	batchOptionsSchema,
	contentAttachmentSchema,
	emailSchema,
	mailboxSchema,
	mailerConfigSchema,
	mailerDefaultsSchema,
	prioritySchema,
	remoteAttachmentSchema,
	tagSchema,
	templateSchema,
} from './schemas';

/* -------------------------------------------------------------------------- */
/*                                   Inputs                                   */
/* -------------------------------------------------------------------------- */

/**
 * A structured mailbox.
 *
 * @example
 * ```ts
 * const mailbox: Mailbox = { email: 'jane@example.com', name: 'Jane Doe' };
 * ```
 */
export type Mailbox = z.input<typeof mailboxSchema>;

/** A single address: `'jane@example.com'`, `'Jane Doe <jane@example.com>'` or a {@link Mailbox}. */
export type Address = z.input<typeof addressSchema>;

/** One address or a list of addresses. */
export type AddressList = z.input<typeof addressListSchema>;

/** Raw attachment data: a base64 string or binary data. */
export type AttachmentContent = z.input<typeof attachmentContentSchema>;

/** An attachment whose data is provided directly. */
export type ContentAttachment = z.input<typeof contentAttachmentSchema>;

/** An attachment that Resend downloads from a public URL. */
export type RemoteAttachment = z.input<typeof remoteAttachmentSchema>;

/** A file attached to an email, provided either inline or by URL. */
export type Attachment = z.input<typeof attachmentSchema>;

/** A key/value label attached to an email. */
export type EmailTag = z.input<typeof tagSchema>;

/** Importance hint for mail clients. */
export type EmailPriority = z.input<typeof prioritySchema>;

/** A Resend template and the variables used to render it. */
export type EmailTemplate = z.input<typeof templateSchema>;

/**
 * An email accepted by `Mailer.send`.
 *
 * @example
 * ```ts
 * const email: EmailMessage = {
 * 	to: { email: 'jane@example.com', name: 'Jane Doe' },
 * 	cc: 'team@example.com',
 * 	bcc: ['audit@example.com'],
 * 	subject: 'Your document is ready',
 * 	html: '<p>Hello Jane!</p>',
 * 	attachments: [{ filename: 'summary.pdf', content: pdfBytes }],
 * };
 * ```
 */
export type EmailMessage = z.input<typeof emailSchema>;

/** An email accepted by `Mailer.sendBatch`: no attachments, scheduling or idempotency key. */
export type BatchEmailMessage = z.input<typeof batchEmailSchema>;

/** Options for `Mailer.sendBatch`. */
export type BatchSendOptions = z.input<typeof batchOptionsSchema>;

/** How Resend validates a batch. */
export type BatchValidationMode = z.output<typeof batchOptionsSchema>['validation'];

/** Values applied to every email unless the email overrides them. */
export type MailerDefaults = z.input<typeof mailerDefaultsSchema>;

/** Options for `Mailer.create`. */
export type MailerConfig = z.input<typeof mailerConfigSchema>;

/** Environment variables read by `Mailer.fromEnv`. */
export interface MailingEnvironment {
	/** Default sender, e.g. `Paperly <no-reply@paperly.app>`. */
	readonly MAILING_FROM?: string;
	/** Default reply-to address. */
	readonly MAILING_REPLY_TO?: string;
	/** The Resend API key. */
	readonly RESEND_API_KEY?: string;
	/** Any other variable; ignored. Allows passing `process.env` directly. */
	readonly [name: string]: string | undefined;
}

/* -------------------------------------------------------------------------- */
/*                                   Results                                  */
/* -------------------------------------------------------------------------- */

/** A successful operation carrying its data. */
export interface MailingSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link MailingError}. */
export interface MailingFailure {
	readonly data?: undefined;
	readonly error: MailingError;
	readonly ok: false;
}

/**
 * The outcome of every mailing operation. Errors are always returned, never
 * thrown, so callers must check `ok` before reading `data`.
 *
 * @example
 * ```ts
 * const result = await mailer.send(email);
 * if (!result.ok) {
 * 	console.error(result.error.code, result.error.issues);
 * 	return;
 * }
 * console.log('Sent', result.data.id);
 * ```
 */
export type MailingResult<T> = MailingSuccess<T> | MailingFailure;

/** A reference to an email accepted by Resend. */
export interface SentEmail {
	/** The Resend email id. */
	readonly id: string;
}

/** An email rejected within a batch sent in `permissive` mode. */
export interface BatchFailure {
	/** Position of the rejected email in the submitted batch. */
	readonly index: number;
	/** Why Resend rejected it. */
	readonly message: string;
}

/** The outcome of a batch send. */
export interface BatchSendReport {
	/** Emails rejected by Resend. Always empty in `strict` mode. */
	readonly failed: readonly BatchFailure[];
	/** Emails accepted by Resend. */
	readonly sent: readonly SentEmail[];
}
