import { describe, expect, test } from 'bun:test';
import { IMAGE_URL, mockVisionModel } from '../testing/mock-model';
import { describeFigure } from './describe-figure';

describe('describeFigure', () => {
	test('returns the trimmed description and the usage', async () => {
		const result = await describeFigure({ imageUrl: IMAGE_URL, model: mockVisionModel({ text: '  Bar chart of revenue by year.\n' }) });

		expect(result.data?.description).toBe('Bar chart of revenue by year.');
		expect(result.data?.usage).toMatchObject({ inputTokens: 1000, outputTokens: 150 });
	});

	test('returns invalid_output with the usage for an empty answer', async () => {
		const result = await describeFigure({ imageUrl: IMAGE_URL, model: mockVisionModel({ text: '   ' }) });

		expect(result.error?.code).toBe('invalid_output');
		expect(result.error?.usage?.outputTokens).toBe(150);
	});

	test('returns provider_error when the call fails', async () => {
		const result = await describeFigure({ imageUrl: IMAGE_URL, model: mockVisionModel({ error: new Error('timeout') }) });

		expect(result.error?.code).toBe('provider_error');
	});
});
