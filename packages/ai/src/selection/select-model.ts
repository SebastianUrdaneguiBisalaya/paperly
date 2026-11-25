/**
 * Model selection with the catalog loaded from the database and the prices in
 * effect now.
 *
 * @module
 */

import type { CatalogModel, SelectableCapability } from '../catalog/catalog';
import { loadModels } from '../catalog/repository';
import type { AiResult } from '../errors';
import { chooseEmbeddingModel, chooseModel } from './choose-model';

/**
 * Loads the catalog and picks the model for a task, with the price in effect now.
 *
 * @example
 * ```ts
 * const model = await selectModel('chat', body.model);
 * if (!model.ok) return apiFailure('validation_error', model.error.message);
 * ```
 */
export async function selectModel(capability: SelectableCapability, id?: string): Promise<AiResult<CatalogModel>> {
	const models = await loadModels();
	return models.ok ? chooseModel(models.data, capability, id) : models;
}

/** Loads the catalog and returns the embedding model with the price in effect now. */
export async function selectEmbeddingModel(): Promise<AiResult<CatalogModel>> {
	const models = await loadModels();
	return models.ok ? chooseEmbeddingModel(models.data) : models;
}
