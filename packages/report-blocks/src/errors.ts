/**
 * Error type and result helpers of the report blocks package. Adapts the
 * `{ ok, value }` results of `@useblocknotes/core` to Paperly's `{ ok, data }`.
 *
 * @module
 */

import type { OperationError, ValidationIssue } from '@useblocknotes/core';

/**
 * Machine-readable error categories:
 *
 * - `invalid_document`: the document fails the report registry (see {@link ReportBlocksError.issues}).
 * - `invalid_operation`: an operation does not have a valid shape.
 * - `unknown_block`: an operation targets a block id that does not exist.
 * - `unknown_anchor`: an operation's `afterId` does not exist.
 * - `duplicate_block_id`: an inserted block reuses an existing id.
 * - `invalid_move`: a block is moved after itself.
 * - `invalid_block`: a block produced by an operation fails the registry.
 */
export type ReportBlocksErrorCode = 'invalid_document' | OperationError['code'];

/** Optional details attached to a {@link ReportBlocksError}. */
export interface ReportBlocksErrorOptions {
	readonly blockId?: string;
	readonly issues?: readonly string[];
	readonly operationIndex?: number;
}

/** The single error type returned by the report blocks package. */
export class ReportBlocksError extends Error {
	override readonly name = 'ReportBlocksError';
	/** The block the error is about, when there is one. */
	readonly blockId: string | null;
	/** The error category. */
	readonly code: ReportBlocksErrorCode;
	/** Every validation problem as `path: message`; empty when there are none. */
	readonly issues: readonly string[];
	/** Position of the rejected operation; `null` for document errors. */
	readonly operationIndex: number | null;

	/**
	 * @param code - The error category.
	 * @param message - A human-readable description.
	 * @param options - The block, operation and validation issues, if any.
	 */
	constructor(code: ReportBlocksErrorCode, message: string, options: ReportBlocksErrorOptions = {}) {
		super(message);
		this.blockId = options.blockId ?? null;
		this.code = code;
		this.issues = options.issues ?? [];
		this.operationIndex = options.operationIndex ?? null;
	}
}

/** A successful operation carrying its data. */
export interface ReportBlocksSuccess<T> {
	readonly data: T;
	readonly error?: undefined;
	readonly ok: true;
}

/** A failed operation carrying a typed {@link ReportBlocksError}. */
export interface ReportBlocksFailure {
	readonly data?: undefined;
	readonly error: ReportBlocksError;
	readonly ok: false;
}

/** The outcome of every report blocks operation; errors are returned, never thrown. */
export type ReportBlocksResult<T> = ReportBlocksSuccess<T> | ReportBlocksFailure;

export function success<T>(data: T): ReportBlocksSuccess<T> {
	return { data, ok: true };
}

export function failure(code: ReportBlocksErrorCode, message: string, options?: ReportBlocksErrorOptions): ReportBlocksFailure {
	return { error: new ReportBlocksError(code, message, options), ok: false };
}

/**
 * One validation issue as `path: message`, e.g. `blocks.2.props: Every row must have one cell per column.`.
 *
 * @param issue - The issue from `@useblocknotes/core`.
 */
export function describeIssue(issue: ValidationIssue): string {
	const path = issue.path.map(String).join('.');
	return path.length > 0 ? `${path}: ${issueMessage(issue)}` : issueMessage(issue);
}

function issueMessage(issue: ValidationIssue): string {
	switch (issue.code) {
		case 'invalid_structure':
		case 'invalid_block_props':
		case 'invalid_inline_props':
			return issue.message;
		case 'duplicate_block_id':
			return `Duplicate block id "${issue.blockId}".`;
		case 'unknown_block_type':
			return `Unknown block type "${issue.type}".`;
		case 'unexpected_content':
			return `Blocks of type "${issue.type}" cannot hold inline content.`;
		case 'unknown_inline_type':
			return `Unknown inline type "${issue.type}".`;
	}
}

/**
 * Converts an `applyOperations` error into a {@link ReportBlocksFailure}.
 *
 * @param error - The error from `@useblocknotes/core`.
 */
export function fromOperationError(error: OperationError): ReportBlocksFailure {
	const operationIndex = error.index;
	switch (error.code) {
		case 'invalid_operation':
			return failure(error.code, `Operation ${operationIndex} is invalid: ${error.message}`, { issues: [error.message], operationIndex });
		case 'unknown_block':
			return failure(error.code, `Operation ${operationIndex} targets the unknown block "${error.blockId}".`, { blockId: error.blockId, operationIndex });
		case 'unknown_anchor':
			return failure(error.code, `Operation ${operationIndex} inserts or moves after the unknown block "${error.afterId}".`, { blockId: error.afterId, operationIndex });
		case 'duplicate_block_id':
			return failure(error.code, `Operation ${operationIndex} reuses the block id "${error.blockId}".`, { blockId: error.blockId, operationIndex });
		case 'invalid_move':
			return failure(error.code, `Operation ${operationIndex} moves the block "${error.blockId}" after itself.`, { blockId: error.blockId, operationIndex });
		case 'invalid_block':
			return failure(error.code, `Operation ${operationIndex} produces an invalid block "${error.blockId}".`, {
				blockId: error.blockId,
				issues: error.issues.map(describeIssue),
				operationIndex,
			});
	}
}
