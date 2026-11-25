/**
 * Error type and result helpers of the RAG package.
 *
 * @module
 */

import type { z } from 'zod';

/**
 * Machine-readable error categories:
 *
 * - `validation_error`: the input or the options are invalid.
 * - `not_found`: the document does not exist in the workspace.
 * - `ai_error`: the embedding model could not be selected, configured or costed.
 * - `embedding_error`: the embedding call failed.
 * - `database_error`: a query failed.
 */
export type RagErrorCode = 'validation_error' | 'not_found' | 'ai_error' | 'embedding_error' | 'database_error';

/** Optional details attached to a {@link RagError}. */
export interface RagErrorOptions {
	/** The underlying error, if any. */
	readonly cause?: Error;
	/** Every validation problem found, one `path: message` entry each. */
	readonly issues?: readonly string[];
}

/** The single error type returned by the RAG package. */
export class RagError extends Error {
	override readonly name = 'RagError';
	/** The error category. */
	readonly code: RagErrorCode;
	/** Every validation problem found. Empty for other errors. */
	readonly issues: readonly string[];

	constructor(code: RagErrorCode, message: string, options: RagErrorOptions = {}) {
		super(message, { cause: options.cause });
		this.code = code;
		this.issues = options.issues ?? [];
	}
}

/** A successful operation carrying its data. */
export interface RagSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link RagError}. */
export interface RagFailure {
	readonly data?: undefined;
	readonly error: RagError;
	readonly ok: false;
}

/** The outcome of every RAG operation; errors are returned, never thrown. */
export type RagResult<T> = RagSuccess<T> | RagFailure;

export function success<T>(data: T): RagSuccess<T> {
	return { data, ok: true };
}

export function failure(code: RagErrorCode, message: string, options?: RagErrorOptions): RagFailure {
	return { error: new RagError(code, message, options), ok: false };
}

/** Converts a Zod error into a `validation_error`. */
export function validationFailure(message: string, error: z.ZodError): RagFailure {
	const issues = error.issues.map(issue => (issue.path.length > 0 ? `${issue.path.map(String).join('.')}: ${issue.message}` : issue.message));
	return failure('validation_error', message, { cause: error, issues });
}

/** Runs an operation, turning a thrown error into `code` (a database or embedding failure). */
export async function attempt<T>(code: 'database_error' | 'embedding_error', message: string, operation: () => Promise<T>): Promise<RagResult<T>> {
	try {
		return success(await operation());
	} catch (thrown) {
		return failure(code, message, { cause: thrown instanceof Error ? thrown : new Error(message, { cause: thrown }) });
	}
}
