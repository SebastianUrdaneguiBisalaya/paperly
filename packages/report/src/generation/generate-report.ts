/**
 * Report generation with a structured-output model from retrieved sources.
 *
 * @module
 */

import { type Block, type CitationProps, citationPropsSchema, createBlockId, type InlineNode, type ReportDocument, validateReport } from '@paperly/report-blocks';
import { generateText, type LanguageModel, type LanguageModelUsage, NoObjectGeneratedError, NoOutputGeneratedError, Output } from 'ai';
import { z } from 'zod';
import { failure, type ReportFailure, type ReportResult, success, zodIssues } from '../errors';
import { type ReportOutput, reportOutputSchema } from './output-schema';
import { REPORT_SYSTEM, reportPrompt } from './prompts';

/** Sources accepted in one call. */
export const MAX_REPORT_SOURCES = 40;

const inputSchema = z.object({
	sources: z
		.array(z.object({ citation: citationPropsSchema, content: z.string().trim().min(1) }))
		.min(1, { error: 'At least one source is required.' })
		.max(MAX_REPORT_SOURCES),
	conversation: z.string().trim().optional(),
	title: z.string().trim().min(1).max(300),
});

/**
 * A retrieved passage the report may cite. A `@paperly/rag` `SearchResult`
 * is one already.
 */
export interface ReportSource {
	readonly citation: CitationProps;
	/** The passage's Markdown. */
	readonly content: string;
}

/** Input of {@link generateReport}. */
export interface GenerateReportInput {
	/** A digest of the conversation the report was asked from (`conversationDigest`); omit for none. */
	readonly conversation?: string;
	/** A structured-output model, from `selectModel('structured_output')` + `languageModel`. */
	readonly model: LanguageModel;
	/** The retrieved passages, best first. */
	readonly sources: readonly ReportSource[];
	/** The report title; it is also the topic the model writes about. */
	readonly title: string;
}

/** Output of {@link generateReport}. */
export interface GeneratedReport {
	/** The report, valid against the `@paperly/report-blocks` registry. */
	readonly content: ReportDocument;
	/** Tokens spent; pass `fromLanguageModelUsage(usage)` to `computeCost`. */
	readonly usage: LanguageModelUsage;
}

/**
 * Writes a report about `title` from the given sources. The model cites
 * sources by number; the numbers are mapped back to the sources' citations
 * (`citation` inline elements), and numbers that match no source are dropped.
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
	const { conversation, sources, title } = parsed.data;

	let output: ReportOutput;
	let usage: LanguageModelUsage;
	try {
		const result = await generateText({
			model: input.model,
			output: Output.object({ schema: reportOutputSchema }),
			prompt: reportPrompt(
				title,
				sources.map(source => ({ content: source.content, label: `${source.citation.documentName}, page ${source.citation.page}` })),
				conversation
			),
			system: REPORT_SYSTEM,
		});
		output = result.output;
		usage = result.usage;
	} catch (caught) {
		return callFailure(caught instanceof Error ? caught : new Error(String(caught)));
	}

	const blocks = toBlocks(output, sources);
	if (!blocks.some(block => block.type === 'heading')) return failure('invalid_output', 'The model wrote no section with text.', { usage });
	const content = validateReport({ blocks, title });
	if (!content.ok) return failure('invalid_output', 'The model output is not a valid report.', { cause: content.error, issues: content.error.issues, usage });
	return success({ content: content.data, usage });
}

/**
 * Maps the model output to report blocks: the summary as a first paragraph,
 * then each section as a level-2 heading followed by its paragraphs, each
 * paragraph ending with its citations. Empty paragraphs and sections are
 * dropped. Every block gets a new id.
 */
export function toBlocks(output: ReportOutput, sources: readonly ReportSource[]): readonly Block[] {
	const summary = output.summary.trim();
	const intro: readonly Block[] = summary ? [paragraph([{ text: summary, type: 'text' }])] : [];
	const sections = output.sections.flatMap<Block>(section => {
		const paragraphs = section.paragraphs.flatMap(entry => {
			const text = entry.text.trim();
			if (!text) return [];
			const citations = [...new Set(entry.sources)].flatMap<InlineNode>(number => {
				const source = sources[number - 1];
				return source ? [{ props: source.citation, type: 'citation' }] : [];
			});
			return [paragraph([{ text, type: 'text' }, ...citations])];
		});
		const heading = section.heading.trim();
		if (paragraphs.length === 0 || !heading) return [];
		const title: Block = { content: [{ text: heading, type: 'text' }], id: createBlockId(), props: { level: 2 }, type: 'heading' };
		return [title, ...paragraphs];
	});
	return [...intro, ...sections];
}

function paragraph(content: readonly InlineNode[]): Block {
	return { content, id: createBlockId(), props: {}, type: 'paragraph' };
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
