/**
 * The structured output asked from the vision model for one page. It is kept
 * simpler than the block model (every field required, no ids, no `bbox`, no
 * links) so providers with strict JSON schemas accept it; `pageToBlocks` maps
 * it to `@paperly/blocks` blocks.
 *
 * @module
 */

import { z } from 'zod';

const visionInlineSchema = z.object({
	bold: z.boolean(),
	italic: z.boolean(),
	text: z.string(),
});

const visionContentSchema = z.array(visionInlineSchema);

/** One block read from the page image. */
export const visionBlockSchema = z.discriminatedUnion('type', [
	z.object({ content: visionContentSchema, level: z.literal([1, 2, 3]), type: z.literal('heading') }),
	z.object({ content: visionContentSchema, type: z.literal('paragraph') }),
	z.object({ content: visionContentSchema, type: z.literal('list_item') }),
	z.object({ rows: z.array(z.array(z.string())), type: z.literal('table') }),
]);

/** The whole page, in reading order. */
export const visionPageSchema = z.object({ blocks: z.array(visionBlockSchema) });

/** A run of text read from the page. */
export type VisionInline = z.output<typeof visionInlineSchema>;

/** The parsed output of the vision model for one page. */
export type VisionPage = z.output<typeof visionPageSchema>;
