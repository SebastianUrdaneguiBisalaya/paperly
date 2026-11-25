import { describe, expect, test } from 'bun:test';
import { TEST_MODELS } from '../testing/fixtures';
import { chooseEmbeddingModel, chooseModel, modelsFor } from './choose-model';

describe('chooseModel', () => {
	test('uses the default of each capability', () => {
		expect(chooseModel(TEST_MODELS, 'chat').data?.id).toBe('openai/gpt-oss-20b');
		expect(chooseModel(TEST_MODELS, 'vision').data?.id).toBe('gpt-6-luna');
		expect(chooseModel(TEST_MODELS, 'structured_output').data?.id).toBe('gpt-6-luna');
	});

	test('accepts models that support the capability', () => {
		expect(chooseModel(TEST_MODELS, 'chat', 'openai/gpt-oss-120b').data?.provider).toBe('groq');
		expect(chooseModel(TEST_MODELS, 'chat', 'gpt-6.1-terra').ok).toBe(true);
		expect(chooseModel(TEST_MODELS, 'vision', 'gpt-6.1-terra').ok).toBe(true);
		expect(chooseModel(TEST_MODELS, 'structured_output', 'gpt-6.2-sol').ok).toBe(true);
	});

	test('rejects models without the capability', () => {
		expect(chooseModel(TEST_MODELS, 'vision', 'openai/gpt-oss-20b').error?.code).toBe('unsupported_capability');
		expect(chooseModel(TEST_MODELS, 'chat', 'gpt-6.2-sol').error?.code).toBe('unsupported_capability');
		expect(chooseModel(TEST_MODELS, 'chat', 'text-embedding-3-small').error?.code).toBe('unsupported_capability');
	});

	test('rejects unknown or inactive models, including an inactive default', () => {
		expect(chooseModel(TEST_MODELS, 'chat', 'gpt-4o').error?.code).toBe('unknown_model');
		const withoutDefault = TEST_MODELS.filter(model => model.id !== 'openai/gpt-oss-20b');
		expect(chooseModel(withoutDefault, 'chat').error?.code).toBe('unknown_model');
	});
});

describe('chooseEmbeddingModel', () => {
	test('returns the fixed embedding model', () => {
		expect(chooseEmbeddingModel(TEST_MODELS).data?.id).toBe('text-embedding-3-small');
		expect(chooseEmbeddingModel(TEST_MODELS.filter(model => model.id !== 'text-embedding-3-small')).error?.code).toBe('unknown_model');
	});
});

describe('modelsFor', () => {
	test('lists the selectable models of each capability', () => {
		expect(modelsFor(TEST_MODELS, 'chat').map(model => model.id)).toEqual(['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'gpt-6-luna', 'gpt-6.1-terra']);
		expect(modelsFor(TEST_MODELS, 'vision').map(model => model.id)).toEqual(['gpt-6-luna', 'gpt-6.1-terra']);
		expect(modelsFor(TEST_MODELS, 'structured_output').map(model => model.id)).toEqual(['gpt-6-luna', 'gpt-6.2-sol']);
	});
});
