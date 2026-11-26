import { describe, expect, test } from 'bun:test';
import { type CatalogModel, DEFAULT_MODELS } from '../catalog/catalog';
import { toChatModelOptions } from './chat-models';

function model(id: string, capabilities: CatalogModel['capabilities']): CatalogModel {
	const prices = { cachedInput: 0, input: 1, output: 2 };
	return { capabilities, id, longContext: null, priceEffectiveFrom: new Date(0), priceId: `price-${id}`, prices, provider: 'openai' };
}

describe('toChatModelOptions', () => {
	test('keeps only chat models and puts the default one first, marked', () => {
		const options = toChatModelOptions([model('a-chat', ['chat']), model('vision-only', ['vision']), model(DEFAULT_MODELS.chat, ['chat', 'structured_output'])]);
		expect(options).toEqual([
			{ id: DEFAULT_MODELS.chat, isDefault: true, provider: 'openai' },
			{ id: 'a-chat', isDefault: false, provider: 'openai' },
		]);
	});

	test('marks none when the default model is inactive', () => {
		expect(toChatModelOptions([model('a-chat', ['chat'])]).map(option => option.isDefault)).toEqual([false]);
	});
});
