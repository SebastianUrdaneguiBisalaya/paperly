/**
 * Scanned or unreadable pages to blocks, read by a vision model.
 *
 * @module
 */

import { type Block, blocksSchema, type Inline } from '@paperly/blocks';
import { generateText, type LanguageModel, type LanguageModelUsage, Output } from 'ai';
import { z } from 'zod';
import { failure, type OcrResult, success } from '../errors';
import { callFailure, imageMessage, imageUrlSchema, inputFailure } from '../model/call';
import { PAGE_TO_BLOCKS_INSTRUCTION, PAGE_TO_BLOCKS_SYSTEM } from './prompts';
import { type VisionInline, type VisionPage, visionPageSchema } from './schemas';

const inputSchema = z.object({
	imageUrl: imageUrlSchema,
	page: z.number().int().positive(),
});

/** Input of {@link pageToBlocks}. */
export interface PageToBlocksInput {
	/** Presigned `https` URL of the page render. */
	readonly imageUrl: string;
	/** A vision model, from `selectModel('vision')` + `languageModel`. */
	readonly model: LanguageModel;
	/** The 1-based page number the blocks belong to. */
	readonly page: number;
}

/** Output of {@link pageToBlocks}. */
export interface PageBlocks {
	/** The page blocks in reading order, without `bbox`. */
	readonly blocks: readonly Block[];
	/** Tokens spent; pass `fromLanguageModelUsage(usage)` to `computeCost`. */
	readonly usage: LanguageModelUsage;
}

/**
 * Reads a page image into blocks with a vision model. The image goes to the
 * provider by URL; its bytes are never loaded. Blocks have no `bbox`, because
 * vision coordinates are not reliable; their ids are `p<page>-b<index>`, like
 * digital pages.
 *
 * @returns The validated blocks and the usage, or `validation_error`,
 * `invalid_output` or `provider_error`.
 *
 * @example
 * ```ts
 * const blocks = await pageToBlocks({ imageUrl: presignedGetUrl, model, page: 3 });
 * if (!blocks.ok) return blocks;
 * const cost = computeCost(selected, fromLanguageModelUsage(blocks.data.usage));
 * ```
 */
export async function pageToBlocks(input: PageToBlocksInput): Promise<OcrResult<PageBlocks>> {
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) return inputFailure(parsed.error);
	const { imageUrl, page } = parsed.data;

	let output: VisionPage;
	let usage: LanguageModelUsage;
	try {
		const result = await generateText({
			messages: [imageMessage(PAGE_TO_BLOCKS_INSTRUCTION, imageUrl)],
			model: input.model,
			output: Output.object({ schema: visionPageSchema }),
			system: PAGE_TO_BLOCKS_SYSTEM,
		});
		output = result.output;
		usage = result.usage;
	} catch (caught) {
		return callFailure(caught instanceof Error ? caught : new Error(String(caught)));
	}

	const blocks = blocksSchema.safeParse(toBlocks(output, page));
	if (!blocks.success) {
		const issues = blocks.error.issues.map(issue => `${issue.path.map(String).join('.')}: ${issue.message}`);
		return failure('invalid_output', 'The model output is not a valid list of blocks.', { cause: blocks.error, issues, usage });
	}
	return success({ blocks: blocks.data, usage });
}

/** Maps the model output to blocks, dropping empty ones and false inline flags. */
function toBlocks(output: VisionPage, page: number): Block[] {
	const blocks: Block[] = [];
	const id = () => `p${page}-b${blocks.length}`;
	for (const block of output.blocks) {
		if (block.type === 'table') {
			if (block.rows.length > 0) blocks.push({ id: id(), page, rows: block.rows.map(row => row.map(cell => (cell ? [{ text: cell }] : []))), type: 'table' });
			continue;
		}
		const content = block.content.filter(inline => inline.text.length > 0).map(toInline);
		if (content.length === 0) continue;
		blocks.push(block.type === 'heading' ? { content, id: id(), level: block.level, page, type: 'heading' } : { content, id: id(), page, type: block.type });
	}
	return blocks;
}

function toInline({ bold, italic, text }: VisionInline): Inline {
	return { text, ...(bold ? { bold } : {}), ...(italic ? { italic } : {}) };
}
