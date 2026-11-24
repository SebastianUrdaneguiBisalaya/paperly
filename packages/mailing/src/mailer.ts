/**
 * The email service, backed by [Resend](https://resend.com).
 *
 * @module
 */

import { type CreateBatchOptions, type CreateEmailOptions, Resend, type Attachment as ResendAttachment } from 'resend';
import type { z } from 'zod';
import { failure, fromZodError, MailingError, type MailingErrorCode, success } from './errors';
import { type attachmentSchema, type batchEmailSchema, batchOptionsSchema, batchSchema, emailIdSchema, emailSchema, mailerConfigSchema, type mailerDefaultsSchema } from './schemas';
import type { BatchEmailMessage, BatchSendOptions, BatchSendReport, EmailMessage, EmailPriority, MailerConfig, MailerDefaults, MailingEnvironment, MailingResult, SentEmail } from './types';

type ParsedBatchEmail = z.output<typeof batchEmailSchema>;
type ParsedDefaults = z.output<typeof mailerDefaultsSchema>;
type ParsedAttachment = z.output<typeof attachmentSchema>;
type ResendBatchEmail = CreateBatchOptions[number];

/** The error shape returned by the Resend SDK. */
interface ResendError {
	readonly message: string;
	readonly name: string;
	readonly statusCode: number | null;
}

const PROVIDER = 'resend';

/** Headers emitted for each {@link EmailPriority}. */
const PRIORITY_HEADERS: Readonly<Record<EmailPriority, Readonly<Record<string, string>>>> = {
	high: { Importance: 'high', 'X-MSMail-Priority': 'High', 'X-Priority': '1' },
	low: { Importance: 'low', 'X-MSMail-Priority': 'Low', 'X-Priority': '5' },
	normal: { Importance: 'normal', 'X-MSMail-Priority': 'Normal', 'X-Priority': '3' },
};

/** Maps Resend error names to {@link MailingErrorCode}s; unlisted names become `transport_error`. */
const RESEND_ERROR_CODES: Readonly<Record<string, MailingErrorCode>> = {
	daily_quota_exceeded: 'quota_exceeded',
	invalid_access: 'unauthorized',
	invalid_api_key: 'unauthorized',
	invalid_attachment: 'validation_error',
	invalid_from_address: 'validation_error',
	invalid_idempotency_key: 'validation_error',
	invalid_idempotent_request: 'validation_error',
	invalid_parameter: 'validation_error',
	missing_api_key: 'unauthorized',
	missing_required_field: 'validation_error',
	monthly_quota_exceeded: 'quota_exceeded',
	not_found: 'not_found',
	rate_limit_exceeded: 'rate_limited',
	restricted_api_key: 'unauthorized',
	validation_error: 'validation_error',
};

/**
 * Sends emails through Resend. Every input is validated with Zod and every
 * failure (invalid input, configuration, Resend or network errors) is returned
 * as a {@link MailingResult}; no method ever throws.
 *
 * @example
 * ```ts
 * const created = Mailer.create({
 * 	apiKey: process.env.RESEND_API_KEY ?? '',
 * 	defaults: { from: { email: 'no-reply@paperly.app', name: 'Paperly' } },
 * });
 * if (!created.ok) throw created.error;
 *
 * const result = await created.data.send({
 * 	to: 'jane@example.com',
 * 	cc: ['manager@example.com'],
 * 	bcc: 'audit@example.com',
 * 	subject: 'Your summary is ready',
 * 	html: '<p>Find your summary attached.</p>',
 * 	attachments: [{ filename: 'summary.pdf', content: pdfBytes }],
 * 	priority: 'high',
 * });
 * ```
 */
export class Mailer {
	readonly #client: Resend;
	readonly #defaults: ParsedDefaults;

	private constructor(client: Resend, defaults: ParsedDefaults) {
		this.#client = client;
		this.#defaults = defaults;
	}

	/**
	 * Creates a mailer from an explicit configuration.
	 *
	 * @param config - The Resend API key and the defaults applied to every email.
	 * @returns The mailer, or an `invalid_configuration` error.
	 */
	static create(config: MailerConfig): MailingResult<Mailer> {
		const parsed = mailerConfigSchema.safeParse(config);
		if (!parsed.success) return failure(fromZodError('invalid_configuration', 'Invalid mailer configuration.', parsed.error));

		try {
			return success(new Mailer(new Resend(parsed.data.apiKey), parsed.data.defaults ?? {}));
		} catch (thrown) {
			return failure(unexpectedError('invalid_configuration', thrown instanceof Error ? thrown : new Error('Unexpected mailing failure.', { cause: thrown })));
		}
	}

	/**
	 * Creates a mailer from environment variables: `RESEND_API_KEY`, `MAILING_FROM`
	 * and `MAILING_REPLY_TO`.
	 *
	 * @param env - The variables to read. Defaults to `process.env`.
	 * @param defaults - Extra defaults; they take precedence over the environment.
	 * @returns The mailer, or an `invalid_configuration` error.
	 *
	 * @example
	 * ```ts
	 * const created = Mailer.fromEnv();
	 * if (created.ok) await created.data.send({ to: 'jane@example.com', subject: 'Hi', text: 'Hello!' });
	 * ```
	 */
	static fromEnv(env: MailingEnvironment = process.env, defaults: MailerDefaults = {}): MailingResult<Mailer> {
		return Mailer.create({
			apiKey: env.RESEND_API_KEY ?? '',
			defaults: {
				...defaults,
				from: defaults.from ?? (env.MAILING_FROM || undefined),
				replyTo: defaults.replyTo ?? (env.MAILING_REPLY_TO || undefined),
			},
		});
	}

	/**
	 * Sends a single email.
	 *
	 * @param email - The email to send. Its `from` falls back to the default sender.
	 * @returns The Resend email id, or a {@link MailingError}.
	 */
	async send(email: EmailMessage): Promise<MailingResult<SentEmail>> {
		const parsed = emailSchema.safeParse(email);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid email.', parsed.error));

		const base = this.#toResendEmail(parsed.data);
		if (!base.ok) return base;

		const { attachments = [], idempotencyKey, scheduledAt } = parsed.data;
		const payload: CreateEmailOptions = {
			...base.data,
			...(attachments.length > 0 ? { attachments: attachments.map(toResendAttachment) } : {}),
			...(scheduledAt ? { scheduledAt } : {}),
		};

		return await request(async () => {
			const { data, error } = await this.#client.emails.send(payload, idempotencyKey ? { idempotencyKey } : {});
			return error ? failure(resendError(error)) : success({ id: data.id });
		});
	}

	/**
	 * Sends up to 100 emails in a single request. Batches do not support
	 * attachments or scheduling.
	 *
	 * @param emails - The emails to send.
	 * @param options - Idempotency key and validation mode (`strict` by default).
	 * @returns The accepted and rejected emails, or a {@link MailingError}.
	 *
	 * @example
	 * ```ts
	 * const result = await mailer.sendBatch(
	 * 	users.map(user => ({ to: user.email, subject: 'Welcome!', text: `Hi ${user.name}!` })),
	 * 	{ validation: 'permissive' }
	 * );
	 * ```
	 */
	async sendBatch(emails: readonly BatchEmailMessage[], options: BatchSendOptions = {}): Promise<MailingResult<BatchSendReport>> {
		const parsedEmails = batchSchema.safeParse(emails);
		if (!parsedEmails.success) return failure(fromZodError('validation_error', 'Invalid batch.', parsedEmails.error));

		const parsedOptions = batchOptionsSchema.safeParse(options);
		if (!parsedOptions.success) return failure(fromZodError('validation_error', 'Invalid batch options.', parsedOptions.error));

		const payload: ResendBatchEmail[] = [];
		for (const email of parsedEmails.data) {
			const resendEmail = this.#toResendEmail(email);
			if (!resendEmail.ok) return resendEmail;
			payload.push(resendEmail.data);
		}

		const { idempotencyKey, validation } = parsedOptions.data;
		const requestOptions = idempotencyKey ? { idempotencyKey } : {};

		return await request(async () => {
			if (validation === 'permissive') {
				const { data, error } = await this.#client.batch.send(payload, { ...requestOptions, batchValidation: 'permissive' });
				return error ? failure(resendError(error)) : success({ failed: data.errors, sent: data.data });
			}

			const { data, error } = await this.#client.batch.send(payload, { ...requestOptions, batchValidation: 'strict' });
			return error ? failure(resendError(error)) : success({ failed: [], sent: data.data });
		});
	}

	/**
	 * Cancels an email scheduled with `scheduledAt` before it is delivered.
	 *
	 * @param id - The id returned by {@link Mailer.send}.
	 * @returns The id of the cancelled email, or a {@link MailingError}.
	 */
	async cancel(id: string): Promise<MailingResult<SentEmail>> {
		const parsed = emailIdSchema.safeParse(id);
		if (!parsed.success) return failure(fromZodError('validation_error', 'Invalid email id.', parsed.error));

		return await request(async () => {
			const { data, error } = await this.#client.emails.cancel(parsed.data);
			return error ? failure(resendError(error)) : success({ id: data.id });
		});
	}

	/** Applies the defaults and maps a validated email to Resend's payload. */
	#toResendEmail(email: ParsedBatchEmail): MailingResult<ResendBatchEmail> {
		const defaults = this.#defaults;
		const from = email.from ?? defaults.from;
		if (!from) {
			return failure(new MailingError('validation_error', 'Invalid email.', { issues: ['from: Set a sender on the email or in the mailer defaults.'] }));
		}

		const replyTo = email.replyTo ?? defaults.replyTo ?? [];
		const headers = { ...(email.priority ? PRIORITY_HEADERS[email.priority] : {}), ...defaults.headers, ...email.headers };
		const tags = [...new Map([...(defaults.tags ?? []), ...(email.tags ?? [])].map(tag => [tag.name, tag])).values()];

		const base = {
			from,
			to: [...email.to],
			...(email.cc?.length ? { cc: [...email.cc] } : {}),
			...(email.bcc?.length ? { bcc: [...email.bcc] } : {}),
			...(replyTo.length > 0 ? { replyTo: [...replyTo] } : {}),
			...(Object.keys(headers).length > 0 ? { headers } : {}),
			...(tags.length > 0 ? { tags } : {}),
			...(email.topicId ? { topicId: email.topicId } : {}),
		};

		if (email.template !== undefined) {
			return success({ ...base, template: email.template, ...(email.subject ? { subject: email.subject } : {}) });
		}
		if (email.html !== undefined) {
			return success({ ...base, html: email.html, subject: email.subject, ...(email.text ? { text: email.text } : {}) });
		}
		if (email.text !== undefined) {
			return success({ ...base, subject: email.subject, text: email.text });
		}
		return failure(new MailingError('validation_error', 'Invalid email.', { issues: ['html: The email needs an "html" or "text" body.'] }));
	}
}

/** Runs a Resend call, converting any thrown exception into a returned `transport_error`. */
async function request<T>(operation: () => Promise<MailingResult<T>>): Promise<MailingResult<T>> {
	try {
		return await operation();
	} catch (thrown) {
		return failure(unexpectedError('transport_error', thrown instanceof Error ? thrown : new Error('Unexpected mailing failure.', { cause: thrown })));
	}
}

function unexpectedError(code: MailingErrorCode, cause: Error): MailingError {
	return new MailingError(code, cause.message || 'Unexpected mailing failure.', { cause, provider: PROVIDER });
}

function resendError(error: ResendError): MailingError {
	return new MailingError(RESEND_ERROR_CODES[error.name] ?? 'transport_error', error.message, {
		cause: error,
		provider: PROVIDER,
		statusCode: error.statusCode,
	});
}

function toResendAttachment(attachment: ParsedAttachment): ResendAttachment {
	const metadata = {
		...(attachment.contentType ? { contentType: attachment.contentType } : {}),
		...(attachment.contentId ? { contentId: attachment.contentId } : {}),
	};

	if (attachment.content !== undefined) {
		return { ...metadata, content: attachment.content, filename: attachment.filename };
	}
	return { ...metadata, path: attachment.path, ...(attachment.filename ? { filename: attachment.filename } : {}) };
}
