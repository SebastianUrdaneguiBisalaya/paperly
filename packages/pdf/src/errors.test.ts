import { describe, expect, test } from 'bun:test';
import { AbortException, InvalidPDFException, PasswordException, PasswordResponses, ResponseException } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { PdfError, toPdfError } from './errors';

/** pdf.js declares its exceptions on an untyped base class; at runtime they are real `Error`s. */
function asError(exception: object): Error {
	if (!(exception instanceof Error)) throw new TypeError('Expected an Error instance.');
	return exception;
}

describe('toPdfError', () => {
	test('maps pdf.js exceptions to error codes', () => {
		expect(toPdfError(asError(new InvalidPDFException('bad header'))).code).toBe('invalid_pdf');
		expect(toPdfError(asError(new PasswordException('need', PasswordResponses.NEED_PASSWORD))).code).toBe('password_required');
		expect(toPdfError(asError(new PasswordException('wrong', PasswordResponses.INCORRECT_PASSWORD))).code).toBe('incorrect_password');
		expect(toPdfError(asError(new AbortException('stop'))).code).toBe('aborted');
	});

	test('keeps the HTTP status of a failed download', () => {
		const error = toPdfError(asError(new ResponseException('Not found', 404, true)));
		expect([error.code, error.status]).toEqual(['network_error', 404]);
	});

	test('matches FormatError by name', () => {
		const formatError = new Error('Bad XRef');
		formatError.name = 'FormatError';
		expect(toPdfError(formatError).code).toBe('malformed_pdf');
	});

	test('returns a PdfError unchanged and maps anything else to unknown_error', () => {
		const original = new PdfError('document_closed', 'closed');
		expect(toPdfError(original)).toBe(original);

		const unknown = toPdfError(new TypeError('oops'));
		expect([unknown.code, unknown.message]).toEqual(['unknown_error', 'oops']);
	});
});
