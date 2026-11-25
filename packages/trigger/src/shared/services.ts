/**
 * Services shared by the tasks, created on first use, and result helpers.
 *
 * @module
 */

import { type CatalogModel, computeCost, fromLanguageModelUsage, languageModel, selectModel } from '@paperly/ai';
import { recordUsage, type UsageFeature } from '@paperly/billing';
import { Storage } from '@paperly/storage';
import { logger } from '@trigger.dev/sdk';
import type { LanguageModel, LanguageModelUsage } from 'ai';

let storage: Storage | undefined;

/** The S3 service, from `AWS_*` environment variables. */
export function getStorage(): Storage {
	if (storage) return storage;
	storage = orThrow(Storage.fromEnv());
	return storage;
}

/** The data of a successful result; throws the error otherwise, failing the attempt. */
export function orThrow<T>(result: { readonly data: T; readonly ok: true } | { readonly error: Error; readonly ok: false }): T {
	if (!result.ok) throw result.error;
	return result.data;
}

/** The vision model with the price in effect now. */
export interface VisionModel {
	readonly catalog: CatalogModel;
	readonly model: LanguageModel;
}

/** Selects the default vision model. */
export async function loadVisionModel(): Promise<VisionModel> {
	const catalog = orThrow(await selectModel('vision'));
	return { catalog, model: orThrow(languageModel(catalog)) };
}

/** What a recorded usage is charged to, and the document or report that spent it (for logs). */
export interface UsageOwner {
	readonly id: string;
	readonly userId: string;
	readonly workspaceId: string;
}

/**
 * Records the tokens of one language model call for the owner's user.
 * A recording failure is logged, not thrown: retrying would pay for the call again.
 */
export async function recordModelUsage(owner: UsageOwner, catalog: CatalogModel, usage: LanguageModelUsage, feature: UsageFeature): Promise<void> {
	const cost = computeCost(catalog, fromLanguageModelUsage(usage));
	if (!cost.ok) return logger.error('Could not compute the usage cost', { error: cost.error.message, feature, id: owner.id });
	const recorded = await recordUsage({ cost: cost.data, feature, provider: catalog.provider, userId: owner.userId, workspaceId: owner.workspaceId });
	if (!recorded.ok) logger.error('Could not record the usage', { error: recorded.error.message, feature, id: owner.id });
}
