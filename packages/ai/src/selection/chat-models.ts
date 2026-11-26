/**
 * The chat models a user can pick in the composer.
 *
 * @module
 */

import { type CatalogModel, DEFAULT_MODELS, type Provider } from '../catalog/catalog';
import { loadModels } from '../catalog/repository';
import type { AiResult } from '../errors';
import { modelsFor } from './choose-model';

/** A chat model offered to the user. */
export interface ChatModelOption {
	/** The provider's model id; send it as `model` with a message. */
	readonly id: string;
	/** Whether answers use it when no model is picked. */
	readonly isDefault: boolean;
	readonly provider: Provider;
}

/**
 * The chat models of the catalog, the default one first.
 *
 * @param models - The active models with a price (`loadModels`).
 */
export function toChatModelOptions(models: readonly CatalogModel[]): readonly ChatModelOption[] {
	const options = modelsFor(models, 'chat').map(model => ({ id: model.id, isDefault: model.id === DEFAULT_MODELS.chat, provider: model.provider }));
	return [...options.filter(option => option.isDefault), ...options.filter(option => !option.isDefault)];
}

/**
 * Loads the active chat models with a price, the default one first and
 * marked.
 *
 * @returns The models, or a `database_error`.
 */
export async function listChatModels(): Promise<AiResult<readonly ChatModelOption[]>> {
	const models = await loadModels();
	return models.ok ? { data: toChatModelOptions(models.data), ok: true } : models;
}
