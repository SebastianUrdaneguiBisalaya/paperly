/**
 * The fixed embedding model from `@paperly/ai`, with its price, ready to use.
 *
 * @module
 */

import { type CatalogModel, embeddingModel, selectEmbeddingModel } from '@paperly/ai';
import type { EmbeddingModel } from 'ai';
import { failure, type RagResult, success } from '../errors';

/** The catalog entry (for costing) and the AI SDK model (for calls). */
export interface Embedder {
	readonly catalog: CatalogModel;
	readonly model: EmbeddingModel;
}

/** Loads the embedding model with the price in effect now. */
export async function loadEmbedder(): Promise<RagResult<Embedder>> {
	const catalog = await selectEmbeddingModel();
	if (!catalog.ok) return failure('ai_error', catalog.error.message, { cause: catalog.error });
	const model = embeddingModel();
	if (!model.ok) return failure('ai_error', model.error.message, { cause: model.error });
	return success({ catalog: catalog.data, model: model.data });
}
