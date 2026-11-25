/**
 * Helpers shared by every vision call: the image message (by URL, never
 * bytes), input validation and the mapping of AI SDK errors to results.
 *
 * @module
 */

import { type ModelMessage, NoObjectGeneratedError, NoOutputGeneratedError } from 'ai';
import { z } from 'zod';
import { failure, type OcrFailure } from '../errors';

/** A presigned `https` URL of the image; the provider downloads it, not this process. */
export const imageUrlSchema = z.url({ protocol: /^https$/, error: 'Expected an https URL.' });

/**
 * The user message that pairs an instruction with an image passed by URL. The
 * AI SDK forwards URLs untouched to providers that accept them (OpenAI does),
 * so the image never enters process memory.
 */
export function imageMessage(instruction: string, imageUrl: string): ModelMessage {
	return {
		content: [
			{ text: instruction, type: 'text' },
			{ data: new URL(imageUrl), mediaType: 'image', type: 'file' },
		],
		role: 'user',
	};
}

/** Converts a Zod input error into a `validation_error`. */
export function inputFailure(error: z.ZodError): OcrFailure {
	const issues = error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
	return failure('validation_error', 'Invalid input.', { cause: error, issues });
}

/**
 * Converts an error thrown by `generateText` into a result: output that failed
 * parsing or the schema is `invalid_output` (with the tokens it spent); anything
 * else is `provider_error`.
 */
export function callFailure(thrown: Error): OcrFailure {
	if (NoObjectGeneratedError.isInstance(thrown)) {
		return failure('invalid_output', 'The model output does not match the expected schema.', { cause: thrown, usage: thrown.usage ?? null });
	}
	if (NoOutputGeneratedError.isInstance(thrown)) return failure('invalid_output', 'The model produced no output.', { cause: thrown });
	return failure('provider_error', thrown.message || 'The model call failed.', { cause: thrown });
}
