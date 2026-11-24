/**
 * Public types of the block model, inferred from the Zod schemas.
 *
 * @module
 */

import type { z } from 'zod';
import type { bboxSchema, blockSchema, figureBlockSchema, headingBlockSchema, inlineSchema, listItemBlockSchema, paragraphBlockSchema, tableBlockSchema } from './schemas';

/** Where a block is on its page: `[x1, y1, x2, y2]` in PDF points, origin at the bottom-left. */
export type BoundingBox = z.output<typeof bboxSchema>;

/** A run of text sharing the same formatting, optionally linked. */
export type Inline = z.output<typeof inlineSchema>;

/** A section heading, level 1 to 3. */
export type HeadingBlock = z.output<typeof headingBlockSchema>;

/** A paragraph of text. */
export type ParagraphBlock = z.output<typeof paragraphBlockSchema>;

/** One item of a list. */
export type ListItemBlock = z.output<typeof listItemBlockSchema>;

/** A table whose first row is the header. */
export type TableBlock = z.output<typeof tableBlockSchema>;

/** An image or chart, stored as an asset and described by an LLM. */
export type FigureBlock = z.output<typeof figureBlockSchema>;

/** Any block of a document. */
export type Block = z.output<typeof blockSchema>;

/** The discriminant of a {@link Block}. */
export type BlockType = Block['type'];
