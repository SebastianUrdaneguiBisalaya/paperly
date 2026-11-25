/**
 * The structured output asked from the report model. It is simpler than the
 * stored content (every field required, sources as numbers instead of
 * citations) so providers with strict JSON schemas accept it;
 * `generateReport` maps it to {@link ReportContent}.
 *
 * @module
 */

import { z } from 'zod';

const outputParagraphSchema = z.object({
	/** The 1-based numbers of the sources the paragraph relies on. */
	sources: z.array(z.int()),
	text: z.string(),
});

const outputSectionSchema = z.object({
	heading: z.string(),
	paragraphs: z.array(outputParagraphSchema),
});

/** The model's answer. */
export const reportOutputSchema = z.object({
	sections: z.array(outputSectionSchema),
	summary: z.string(),
});

/** The parsed model output. */
export type ReportOutput = z.output<typeof reportOutputSchema>;
