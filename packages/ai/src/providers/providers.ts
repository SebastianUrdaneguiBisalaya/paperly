/**
 * The Groq and OpenAI providers, created on first use from `GROQ_API_KEY` and
 * `OPENAI_API_KEY`, so importing the package never needs the keys.
 *
 * @module
 */

import { createGroq, type GroqProvider } from '@ai-sdk/groq';
import { createOpenAI, type OpenAIProvider } from '@ai-sdk/openai';
import type { EmbeddingModel, LanguageModel } from 'ai';
import { z } from 'zod';
import { type CatalogModel, EMBEDDING_MODEL_ID } from '../catalog/catalog';
import { type AiResult, failure, success } from '../errors';

const keySchema = z.string().trim().min(1);

let groq: GroqProvider | undefined;
let openai: OpenAIProvider | undefined;

function groqProvider(): AiResult<GroqProvider> {
	if (groq) return success(groq);
	const apiKey = keySchema.safeParse(process.env.GROQ_API_KEY);
	if (!apiKey.success) return failure('invalid_configuration', 'GROQ_API_KEY is required.');
	groq = createGroq({ apiKey: apiKey.data });
	return success(groq);
}

function openaiProvider(): AiResult<OpenAIProvider> {
	if (openai) return success(openai);
	const apiKey = keySchema.safeParse(process.env.OPENAI_API_KEY);
	if (!apiKey.success) return failure('invalid_configuration', 'OPENAI_API_KEY is required.');
	openai = createOpenAI({ apiKey: apiKey.data });
	return success(openai);
}

/**
 * The AI SDK language model of a catalog model, ready for `generateText` or
 * `streamText`. Pick the model with `selectModel` first.
 *
 * @param model - A model returned by `selectModel`.
 * @returns The language model, or `invalid_configuration` when its API key is missing.
 */
export function languageModel(model: CatalogModel): AiResult<LanguageModel> {
	if (model.provider === 'groq') {
		const provider = groqProvider();
		return provider.ok ? success(provider.data.languageModel(model.id)) : provider;
	}
	const provider = openaiProvider();
	return provider.ok ? success(provider.data.languageModel(model.id)) : provider;
}

/**
 * The fixed embedding model (`text-embedding-3-small`, 1536 dimensions).
 *
 * @returns The embedding model, or `invalid_configuration` when `OPENAI_API_KEY` is missing.
 */
export function embeddingModel(): AiResult<EmbeddingModel> {
	const provider = openaiProvider();
	return provider.ok ? success(provider.data.embeddingModel(EMBEDDING_MODEL_ID)) : provider;
}
