/**
 * Capability-based model selection over already loaded models. Pure: no
 * database access, so it can be tested locally.
 *
 * @module
 */

import { type CatalogModel, DEFAULT_MODELS, EMBEDDING_MODEL_ID, type SelectableCapability } from '../catalog/catalog';
import { type AiResult, failure, success } from '../errors';

/**
 * Picks the model for a task among loaded models. Without an id, the
 * capability's default is used; with one, it must be active and support the
 * capability.
 *
 * @param models - Models from `loadModels`.
 * @param capability - What the model will be used for.
 * @param id - The model the user picked, if any.
 * @returns The model, `unknown_model` or `unsupported_capability`.
 */
export function chooseModel(models: readonly CatalogModel[], capability: SelectableCapability, id?: string): AiResult<CatalogModel> {
	const wanted = id ?? DEFAULT_MODELS[capability];
	const model = models.find(candidate => candidate.id === wanted);
	if (!model) return failure('unknown_model', `Unknown or inactive model "${wanted}".`);
	if (!model.capabilities.includes(capability)) return failure('unsupported_capability', `The model "${model.id}" does not support ${capability}.`);
	return success(model);
}

/**
 * The fixed embedding model among loaded models.
 *
 * @param models - Models from `loadModels`.
 * @returns The model, or `unknown_model` when it is inactive or has no price.
 */
export function chooseEmbeddingModel(models: readonly CatalogModel[]): AiResult<CatalogModel> {
	const model = models.find(candidate => candidate.id === EMBEDDING_MODEL_ID);
	return model ? success(model) : failure('unknown_model', `The embedding model "${EMBEDDING_MODEL_ID}" is inactive or has no price.`);
}

/**
 * Every model a user can pick for a capability, e.g. to fill a model picker.
 *
 * @param models - Models from `loadModels`.
 * @param capability - What the model will be used for.
 */
export function modelsFor(models: readonly CatalogModel[], capability: SelectableCapability): readonly CatalogModel[] {
	return models.filter(model => model.capabilities.includes(capability));
}
