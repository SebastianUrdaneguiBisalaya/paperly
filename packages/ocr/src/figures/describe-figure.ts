/**
 * Text descriptions of images and charts for `figure` blocks.
 *
 * @module
 */

import { generateText, type LanguageModel, type LanguageModelUsage } from 'ai';
import { z } from 'zod';
import { failure, type OcrResult, success } from '../errors';
import { callFailure, imageMessage, imageUrlSchema, inputFailure } from '../model/call';
import { DESCRIBE_FIGURE_INSTRUCTION, DESCRIBE_FIGURE_SYSTEM } from './prompts';

const inputSchema = z.object({ imageUrl: imageUrlSchema });

const descriptionSchema = z.string().trim().min(1);

/** Input of {@link describeFigure}. */
export interface DescribeFigureInput {
	/** Presigned `https` URL of the figure asset. */
	readonly imageUrl: string;
	/** A vision model, from `selectModel('vision')` + `languageModel`. */
	readonly model: LanguageModel;
}

/** Output of {@link describeFigure}. */
export interface FigureDescription {
	/** The text for `FigureBlock.description`. */
	readonly description: string;
	/** Tokens spent; pass `fromLanguageModelUsage(usage)` to `computeCost`. */
	readonly usage: LanguageModelUsage;
}

/**
 * Describes an image or chart with a vision model. The image goes to the
 * provider by URL; its bytes are never loaded.
 *
 * @returns The description and the usage, or `validation_error`,
 * `invalid_output` (empty answer) or `provider_error`.
 *
 * @example
 * ```ts
 * const figure = await describeFigure({ imageUrl: presignedGetUrl, model });
 * if (figure.ok) block = { ...block, description: figure.data.description };
 * ```
 */
export async function describeFigure(input: DescribeFigureInput): Promise<OcrResult<FigureDescription>> {
	const parsed = inputSchema.safeParse(input);
	if (!parsed.success) return inputFailure(parsed.error);

	let text: string;
	let usage: LanguageModelUsage;
	try {
		const result = await generateText({
			messages: [imageMessage(DESCRIBE_FIGURE_INSTRUCTION, parsed.data.imageUrl)],
			model: input.model,
			system: DESCRIBE_FIGURE_SYSTEM,
		});
		text = result.text;
		usage = result.usage;
	} catch (caught) {
		return callFailure(caught instanceof Error ? caught : new Error(String(caught)));
	}

	const description = descriptionSchema.safeParse(text);
	if (!description.success) return failure('invalid_output', 'The model returned an empty description.', { cause: description.error, usage });
	return success({ description: description.data, usage });
}
