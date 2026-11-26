import { listChatModels } from '@paperly/ai';
import { apiSuccess, fromAiError } from '@paperly/api';
import { route } from '@paperly/api/server';

/** The active chat models, the default one first and marked, for the composer's model picker. */
export const GET = route({
	handler: async () => {
		const models = await listChatModels();
		return models.ok ? apiSuccess(models.data) : fromAiError(models.error);
	},
});
