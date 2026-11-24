/**
 * `@paperly/mailing`: a fully typed email service backed by Resend and validated with Zod.
 *
 * Supports a default sender, CC, BCC, reply-to, attachments (inline, remote and
 * `cid:` embedded images), HTML/text or template bodies, custom headers, priority,
 * tags, scheduling and cancellation, idempotency keys and batch sending.
 * Every error is returned as a {@link MailingResult}; nothing is thrown.
 *
 * @example
 * ```ts
 * import { Mailer } from '@paperly/mailing';
 *
 * const created = Mailer.fromEnv(); // RESEND_API_KEY, MAILING_FROM, MAILING_REPLY_TO
 * if (!created.ok) return console.error(created.error.issues);
 *
 * const result = await created.data.send({
 * 	to: { email: 'jane@example.com', name: 'Jane Doe' },
 * 	cc: 'team@example.com',
 * 	bcc: ['audit@example.com'],
 * 	subject: 'Your document is ready',
 * 	html: '<p>Hello Jane!</p>',
 * 	attachments: [{ filename: 'summary.pdf', content: pdfBytes }],
 * });
 *
 * if (!result.ok) console.error(result.error.code, result.error.issues);
 * ```
 *
 * @packageDocumentation
 */

export { MailingError, type MailingErrorCode, type MailingErrorOptions } from './errors';
export { Mailer } from './mailer';
export type {
	Address,
	AddressList,
	Attachment,
	AttachmentContent,
	BatchEmailMessage,
	BatchFailure,
	BatchSendOptions,
	BatchSendReport,
	BatchValidationMode,
	ContentAttachment,
	EmailMessage,
	EmailPriority,
	EmailTag,
	EmailTemplate,
	Mailbox,
	MailerConfig,
	MailerDefaults,
	MailingEnvironment,
	MailingFailure,
	MailingResult,
	MailingSuccess,
	RemoteAttachment,
	SentEmail,
} from './types';
