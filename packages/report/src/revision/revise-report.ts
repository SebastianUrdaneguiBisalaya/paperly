/**
 * Report revision: a structured-output model answers block operations for an
 * instruction, streamed one by one as each is complete, and every operation
 * is checked against the report as it arrives.
 *
 * @module
 */

import { type AiOperation, type AiStreamEvent, applyReportOperations } from '@paperly/report-blocks';
import { type LanguageModel, type LanguageModelUsage, NoObjectGeneratedError, NoOutputGeneratedError, Output, streamText } from 'ai';
import { failure, type ReportFailure, type ReportResult, success } from '../errors';
import { REVISION_SYSTEM, type RevisionContext, revisionPrompt } from './context';
import { revisionElementSchema } from './output-schema';
import { toOperation } from './to-operation';

/** Most operations accepted in one revision. */
export const MAX_REVISION_OPERATIONS = 50;

/** Input of {@link reviseReport}. */
export interface ReviseReportInput extends RevisionContext {
	/** A structured-output model, from `selectModel('structured_output')` + `languageModel`. */
	readonly model: LanguageModel;
	/** Called with each operation as soon as it is complete and valid, e.g. to publish it to the editor. */
	readonly onEvent?: (event: AiStreamEvent) => Promise<void> | void;
}

/** Output of {@link reviseReport}. */
export interface RevisedReport {
	/** The operations, valid against the report, in order. */
	readonly operations: readonly AiOperation[];
	/** Tokens spent; pass `fromLanguageModelUsage(usage)` to `computeCost`. */
	readonly usage: LanguageModelUsage;
}

/**
 * Asks the model for the operations that apply `instruction` to the report.
 * Each element is mapped to an operation and applied to a working copy as it
 * arrives, so an operation that targets an unknown block or produces an
 * invalid block stops the revision before anything else is published.
 *
 * @returns The operations and the usage, or `invalid_output` (with the tokens
 * spent when known) or `provider_error`.
 *
 * @example
 * ```ts
 * const revised = await reviseReport({ document, instruction, model, onEvent: event => stream.append(event), selection, sources, versionLog });
 * if (!revised.ok) return revised;
 * ```
 */
export async function reviseReport(input: ReviseReportInput): Promise<ReportResult<RevisedReport>> {
	const abort = new AbortController();
	const result = streamText({
		abortSignal: abort.signal,
		model: input.model,
		output: Output.array({ element: revisionElementSchema, maxItems: MAX_REVISION_OPERATIONS }),
		prompt: revisionPrompt(input),
		system: REVISION_SYSTEM,
	});

	const operations: AiOperation[] = [];
	let working = input.document;
	let rejected: ReportFailure | null = null;
	try {
		for await (const element of result.elementStream) {
			const operation = toOperation(element, input.sources);
			const applied = operation.ok ? applyReportOperations(working, [operation.data]) : null;
			if (!operation.ok || !applied?.ok) {
				const message = operation.ok ? (applied?.error?.message ?? 'Invalid operation.') : operation.error.message;
				rejected = failure('invalid_output', `Operation ${operations.length} is invalid: ${message}`, { issues: applied?.error?.issues ?? [] });
				abort.abort();
				break;
			}
			working = applied.data;
			operations.push(operation.data);
			await input.onEvent?.({ operation: operation.data, type: 'operation' });
		}
		if (rejected) return failure('invalid_output', rejected.error.message, { issues: rejected.error.issues, usage: await usageOf(result.totalUsage) });
		return success({ operations, usage: await result.totalUsage });
	} catch (thrown) {
		if (rejected) return failure('invalid_output', rejected.error.message, { issues: rejected.error.issues });
		return callFailure(thrown instanceof Error ? thrown : new Error(String(thrown)));
	}
}

/** The usage of an aborted call, or `null` when the provider reported none. */
async function usageOf(usage: PromiseLike<LanguageModelUsage>): Promise<LanguageModelUsage | null> {
	try {
		return await usage;
	} catch {
		return null;
	}
}

function callFailure(thrown: Error): ReportFailure {
	if (NoObjectGeneratedError.isInstance(thrown)) return failure('invalid_output', 'The model output does not match the expected schema.', { cause: thrown, usage: thrown.usage ?? null });
	if (NoOutputGeneratedError.isInstance(thrown)) return failure('invalid_output', 'The model produced no output.', { cause: thrown });
	return failure('provider_error', thrown.message || 'The model call failed.', { cause: thrown });
}
