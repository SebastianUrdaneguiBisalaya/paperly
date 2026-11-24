/**
 * Error type and result helpers used across the PDF package.
 *
 * @module
 */

import { AbortException, InvalidPDFException, PasswordException, PasswordResponses, RenderingCancelledException, ResponseException } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { z } from 'zod';
import type { PdfFailure, PdfSuccess } from './types';

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the source or the options are invalid.
 * - `invalid_pdf`: the data is not a PDF (bad header, empty or truncated file).
 * - `malformed_pdf`: the file is a PDF, but its structure is corrupt.
 * - `password_required`: the PDF is encrypted and no password was given.
 * - `incorrect_password`: the given password is wrong.
 * - `network_error`: downloading the PDF from its URL failed.
 * - `aborted`: the operation was cancelled.
 * - `document_closed`: the document was used after `close()`.
 * - `callback_error`: a callback passed to `eachPage`, `eachImage`, `eachRender` or `eachTable` threw.
 * - `unknown_error`: any other failure reported by pdf.js or the runtime.
 */
export type PdfErrorCode =
	| 'validation_error'
	| 'invalid_pdf'
	| 'malformed_pdf'
	| 'password_required'
	| 'incorrect_password'
	| 'network_error'
	| 'aborted'
	| 'document_closed'
	| 'callback_error'
	| 'unknown_error';

/** Optional details attached to a {@link PdfError}. */
export interface PdfErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one `path: message` entry each. */
	readonly issues?: readonly string[];
	/** The HTTP status of a failed download, if any. */
	readonly status?: number | null;
}

/**
 * The single error type produced by the PDF package.
 *
 * @example
 * ```ts
 * const result = await PdfDocument.extract(bytes, { text: true });
 * if (!result.ok && result.error.code === 'password_required') askForPassword();
 * ```
 */
export class PdfError extends Error {
	override readonly name = 'PdfError';
	/** The error category. */
	readonly code: PdfErrorCode;
	/** Every validation problem found. Empty for non-validation errors. */
	readonly issues: readonly string[];
	/** The HTTP status of a failed download, or `null`. */
	readonly status: number | null;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - Additional details.
	 */
	constructor(code: PdfErrorCode, message: string, options: PdfErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
		this.status = options.status ?? null;
	}
}

/** Wraps a value in a successful result. */
export function success<T>(data: T): PdfSuccess<T> {
	return { data, ok: true };
}

/** Wraps an error in a failed result. */
export function failure(error: PdfError): PdfFailure {
	return { error, ok: false };
}

/**
 * Converts a Zod error into a `validation_error`, one readable `path: message`
 * entry per issue. For unions, only the issues of the closest branch are reported.
 */
export function fromZodError(message: string, error: z.ZodError): PdfError {
	return new PdfError('validation_error', message, { cause: error, issues: describeIssues(error.issues, []) });
}

function describeIssues(issues: readonly z.core.$ZodIssue[], parentPath: readonly PropertyKey[]): string[] {
	return issues.flatMap(issue => {
		const path = [...parentPath, ...issue.path];
		if (issue.code === 'invalid_union' && issue.errors.length > 0) {
			const closest = issue.errors.reduce((best, branch) => (branch.length < best.length ? branch : best));
			return describeIssues(closest, path);
		}
		return [path.length > 0 ? `${path.map(String).join('.')}: ${issue.message}` : issue.message];
	});
}

/**
 * Converts an error thrown by pdf.js into a {@link PdfError}. pdf.js rebuilds
 * worker errors as its exported exception classes; `FormatError` and
 * `UnknownErrorException` are not exported, so they are matched by name.
 *
 * @param error - The caught error.
 */
export function toPdfError(error: Error): PdfError {
	const options = { cause: error };

	if (error instanceof PdfError) return error;
	if (error instanceof InvalidPDFException) return new PdfError('invalid_pdf', error.message || 'The data is not a valid PDF.', options);
	if (error.name === 'FormatError') return new PdfError('malformed_pdf', error.message || 'The PDF is malformed.', options);
	if (error instanceof PasswordException) {
		return readNumber(error, 'code') === PasswordResponses.INCORRECT_PASSWORD
			? new PdfError('incorrect_password', 'The password is incorrect.', options)
			: new PdfError('password_required', 'The PDF is encrypted and requires a password.', options);
	}
	if (error instanceof ResponseException) {
		const status = readNumber(error, 'status');
		return new PdfError('network_error', error.message || 'The PDF could not be downloaded.', { ...options, status });
	}
	if (error instanceof AbortException || error instanceof RenderingCancelledException) return new PdfError('aborted', error.message || 'The operation was aborted.', options);
	return new PdfError('unknown_error', error.message || 'Unexpected error while processing the PDF.', options);
}

/** Reads a numeric property from an error or its `cause`, without trusting their types. */
function readNumber(error: Error, key: 'code' | 'status'): number | null {
	for (const value of [error, error.cause]) {
		if (typeof value !== 'object' || value === null || !(key in value)) continue;
		const field = Reflect.get(value, key);
		if (typeof field === 'number') return field;
	}
	return null;
}
