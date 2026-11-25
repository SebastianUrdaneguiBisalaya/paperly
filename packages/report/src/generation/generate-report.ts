/**
 * Report generation with a structured-output model from retrieved sources.
 *
 * @module
 */

import { generateText, type LanguageModel, type LanguageModelUsage, NoObjectGeneratedError, NoOutputGeneratedError, Output } from 'ai';
import { z } from 'zod';
import { REPORT_CONTENT_VERSION, type ReportCitation, type ReportContent, type ReportParagraph, reportCitationSchema, reportContentSchema } from '../content/schemas';
import { failure, type ReportFailure, type ReportResult, success, zodIssues } from '../errors';
import { type ReportOutput, reportOutputSchema } from './output-schema';
import { REPORT_SYSTEM, reportPrompt } from './prompts';

/** Sources accepted in one call. */
export const MAX_REPORT_SOURCES = 40;

const inputSchema = z.object({
	sources: z
		.array(z.object({ citation: reportCitationSchema, content: z.string().trim().min(1) }))
		.min(1, { error: 'At least one source is required.' })
		.max(MAX_REPORT_SOURCES),
	title: z.string().trim().min(1).max(300),
});

/**
 * A retrieved passage the report may cite. A `@paperly/rag` `SearchResult`
 * is one already.
 */
export interface ReportSource {
	readonly citation: ReportCitation;
	/** The passage's Markdown. */
	readonly content: string;
}

/** Input of {@link generateReport}. */
export interface GenerateReportInput {
	/** A structured-output model, from `selectModel('structured_output')` + `languageModel`. */
	readonly model: LanguageModel;
	/** The retrieved passages, best first. */
	readonly sources: readonly ReportSource[];
	/** The report title; it is also the topic the model writes about. */
	readonly title: string;
}

/** Output of {@link generateReport}. */
export interface GeneratedReport {
	readonly content: ReportContent;
	/** Tokens spent; pass `fromLanguageModelUsage(usage)` to `computeCost`. */
	readonly usage: LanguageModelUsage;
}

/**
 * Writes a report about `title` from the given sources. The model cites
 * sources by number; the numbers are mapped back to the sources' citations,
 * and numbers that match no source are dropped.
 *
 * @returns The validated content and the usage, or `validation_error`,
 * `invalid_output` or `provider_error`.
 *
 * @example
 * ```ts
 * const found = await searchWorkspace({ query: title, topK: MAX_TOP_K, workspaceId });
 * if (!found.ok) return found;
 * const report = await generateReport({ model, sources: found.data.results, title });
 * ```
 */
export async function generateReport(input: GenerateReportInput): Promise<ReportResult<GeneratedReport>> {
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) return failure('validation_error', 'Invalid input.', { cause: parsed.error, issues: zodIssues(parsed.error) });
	const { sources, title } = parsed.data;

	let output: ReportOutput;
	let usage: LanguageModelUsage;
	try {
		const result = await generateText({
			model: input.model,
			output: Output.object({ schema: reportOutputSchema }),
			prompt: reportPrompt(
				title,
				sources.map(source => ({ content: source.content, label: `${source.citation.documentName}, page ${source.citation.page}` }))
			),
			system: REPORT_SYSTEM,
		});
		output = result.output;
		usage = result.usage;
	} catch (caught) {
		return callFailure(caught instanceof Error ? caught : new Error(String(caught)));
	}

	const content = reportContentSchema.safeParse(toContent(output, title, sources));
	if (!content.success) {
		return failure('invalid_output', 'The model output is not a valid report.', { cause: content.error, issues: zodIssues(content.error), usage });
	}
	return success({ content: content.data, usage });
}

/** Maps the model output to report content, dropping empty paragraphs and sections. */
export function toContent(output: ReportOutput, title: string, sources: readonly ReportSource[]): ReportContent {
	const sections = output.sections.flatMap(section => {
		const blocks = section.paragraphs.flatMap<ReportParagraph>(paragraph => {
			const text = paragraph.text.trim();
			if (!text) return [];
			const numbers = [...new Set(paragraph.sources)];
			const citations = numbers.flatMap(number => {
				const source = sources[number - 1];
				return source ? [source.citation] : [];
			});
			return [{ citations, text, type: 'paragraph' }];
		});
		return blocks.length > 0 ? [{ blocks, heading: section.heading.trim() }] : [];
	});
	const summary = output.summary.trim();
	return { sections, title, version: REPORT_CONTENT_VERSION, ...(summary ? { summary } : {}) };
}

/**
 * Converts an error thrown by `generateText` into a result: output that failed
 * parsing or the schema is `invalid_output` (with the tokens it spent); anything
 * else is `provider_error`.
 */
function callFailure(thrown: Error): ReportFailure {
	if (NoObjectGeneratedError.isInstance(thrown)) {
		return failure('invalid_output', 'The model output does not match the expected schema.', { cause: thrown, usage: thrown.usage ?? null });
	}
	if (NoOutputGeneratedError.isInstance(thrown)) return failure('invalid_output', 'The model produced no output.', { cause: thrown });
	return failure('provider_error', thrown.message || 'The model call failed.', { cause: thrown });
}
