/**
 * `@paperly/blocks`: the document block model shared by digital and scanned
 * pages, rendered by the viewer and cited by the RAG.
 *
 * Every input format implements {@link DocumentExtractor} and emits
 * {@link ExtractedUnit}s (a page, slide or section each), so the pipeline never
 * depends on the format.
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

export { ExtractionError, type ExtractionErrorCode, type ExtractionErrorOptions, extractionFailure, extractionSuccess } from './extraction/errors';
export { extractedAssetSchema, extractedUnitSchema, extractionSourceSchema, extractionSummarySchema } from './extraction/schemas';
export type {
	DocumentExtractor,
	ExtractedAsset,
	ExtractedUnit,
	ExtractionFailure,
	ExtractionResult,
	ExtractionSource,
	ExtractionSuccess,
	ExtractionSummary,
	UnitCallback,
} from './extraction/types';
export { toMarkdown } from './markdown/to-markdown';
export {
	bboxSchema,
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
export type { Block, BlockType, BoundingBox, FigureBlock, HeadingBlock, Inline, ListItemBlock, ParagraphBlock, TableBlock } from './model/types';
