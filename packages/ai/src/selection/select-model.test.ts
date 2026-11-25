import { describe, expect, test } from 'bun:test';
import { modelsFor, selectModel } from './select-model';

describe('selectModel', () => {
	test('uses the default of each capability', () => {
		expect(selectModel('chat').data?.id).toBe('openai/gpt-oss-20b');
		expect(selectModel('vision').data?.id).toBe('gpt-6-luna');
		expect(selectModel('structured_output').data?.id).toBe('gpt-6-luna');
	});

	test('accepts models that support the capability', () => {
		expect(selectModel('chat', 'openai/gpt-oss-120b').data?.provider).toBe('groq');
		expect(selectModel('chat', 'gpt-6.1-terra').ok).toBe(true);
		expect(selectModel('vision', 'gpt-6.1-terra').ok).toBe(true);
		expect(selectModel('structured_output', 'gpt-6.2-sol').ok).toBe(true);
	});

	test('rejects models without the capability', () => {
		expect(selectModel('vision', 'openai/gpt-oss-20b').error?.code).toBe('unsupported_capability');
		expect(selectModel('chat', 'gpt-6.2-sol').error?.code).toBe('unsupported_capability');
		expect(selectModel('chat', 'text-embedding-3-small').error?.code).toBe('unsupported_capability');
	});

	test('rejects unknown models', () => {
		expect(selectModel('chat', 'gpt-4o').error?.code).toBe('unknown_model');
	});
});

describe('modelsFor', () => {
	test('lists the selectable models of each capability', () => {
		expect(modelsFor('chat').map(model => model.id)).toEqual(['openai/gpt-oss-20b', 'openai/gpt-oss-120b', 'gpt-6-luna', 'gpt-6.1-terra']);
		expect(modelsFor('vision').map(model => model.id)).toEqual(['gpt-6-luna', 'gpt-6.1-terra']);
		expect(modelsFor('structured_output').map(model => model.id)).toEqual(['gpt-6-luna', 'gpt-6.2-sol']);
	});
});
