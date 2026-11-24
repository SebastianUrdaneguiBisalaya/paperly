/**
 * `@paperly/blocks`: the document block model shared by digital and scanned
 * pages, rendered by the viewer and cited by the RAG.
 *
 * Blocks are the source of truth. Markdown is derived with {@link toMarkdown}
 * (for embeddings, LLM context and reports) and never persisted.
 *
 * @example
 * ```ts
 * import { blocksSchema, toMarkdown } from '@paperly/blocks';
 *
 * const parsed = blocksSchema.safeParse(json);
 * if (parsed.success) console.log(toMarkdown(parsed.data));
 * ```
 *
 * @packageDocumentation
 */

export { toMarkdown } from './markdown/to-markdown';
export {
	blockSchema,
	blocksSchema,
	figureBlockSchema,
	headingBlockSchema,
	inlineSchema,
	inlinesSchema,
	listItemBlockSchema,
	paragraphBlockSchema,
	tableBlockSchema,
} from './model/schemas';
export type { Block, BlockType, FigureBlock, HeadingBlock, Inline, ListItemBlock, ParagraphBlock, TableBlock } from './model/types';
