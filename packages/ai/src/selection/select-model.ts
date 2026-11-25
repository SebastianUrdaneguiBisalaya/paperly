/**
 * Capability-based model selection.
 *
 * @module
 */

import { type CatalogModel, DEFAULT_MODELS, findModel, MODEL_CATALOG, type SelectableCapability } from '../catalog/catalog';
import { type AiResult, failure, success } from '../errors';

/**
 * Picks the model for a task. Without an id, the capability's default is used;
 * with one, it must exist and support the capability.
 *
 * @param capability - What the model will be used for.
 * @param id - The model the user picked, if any.
 * @returns The model, `unknown_model` or `unsupported_capability`.
 *
 * @example
 * ```ts
 * const model = selectModel('chat', body.model);
 * if (!model.ok) return apiFailure('validation_error', model.error.message);
 * ```
 */
export function selectModel(capability: SelectableCapability, id?: string): AiResult<CatalogModel> {
	const model = findModel(id ?? DEFAULT_MODELS[capability]);
	if (!model) return failure('unknown_model', `Unknown model "${id}".`);
	if (!model.capabilities.includes(capability)) return failure('unsupported_capability', `The model "${model.id}" does not support ${capability}.`);
	return success(model);
}

/**
 * Every model a user can pick for a capability, e.g. to fill a model picker.
 *
 * @param capability - What the model will be used for.
 */
export function modelsFor(capability: SelectableCapability): readonly CatalogModel[] {
	return MODEL_CATALOG.filter(model => model.capabilities.some(supported => supported === capability));
}
