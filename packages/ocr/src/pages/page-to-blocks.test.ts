import { describe, expect, test } from 'bun:test';
import { IMAGE_URL, mockVisionModel } from '../testing/mock-model';
import { pageToBlocks } from './page-to-blocks';

const usage = { inputTokens: 1000, outputTokens: 150 };

function answer(blocks: readonly object[]): string {
	return JSON.stringify({ blocks });
}

describe('pageToBlocks', () => {
	test('maps the model output to blocks without bbox', async () => {
		const model = mockVisionModel({
			text: answer([
				{ content: [{ bold: true, italic: false, text: 'Annual report' }], level: 1, type: 'heading' },
				{ content: [{ bold: false, italic: true, text: 'Revenue grew.' }], type: 'paragraph' },
				{ content: [{ bold: false, italic: false, text: '' }], type: 'list_item' },
				{
					rows: [
						['Year', 'Total'],
						['2026', ''],
					],
					type: 'table',
				},
			]),
		});

		const result = await pageToBlocks({ imageUrl: IMAGE_URL, model, page: 3 });

		expect(result.ok).toBe(true);
		expect(result.data?.usage).toMatchObject(usage);
		expect(result.data?.blocks).toEqual([
			{ content: [{ bold: true, text: 'Annual report' }], id: 'p3-b0', level: 1, page: 3, type: 'heading' },
			{ content: [{ italic: true, text: 'Revenue grew.' }], id: 'p3-b1', page: 3, type: 'paragraph' },
			{
				id: 'p3-b2',
				page: 3,
				rows: [
					[[{ text: 'Year' }], [{ text: 'Total' }]],
					[[{ text: '2026' }], []],
				],
				type: 'table',
			},
		]);
	});

	test('sends the image by URL, never as bytes', async () => {
		const model = mockVisionModel({ text: answer([]) });

		await pageToBlocks({ imageUrl: IMAGE_URL, model, page: 1 });

		const parts = model.doGenerateCalls[0]?.prompt.flatMap(message => (message.role === 'user' ? message.content : []));
		const file = parts?.find(part => part.type === 'file');
		expect(file?.type === 'file' ? file.data : null).toEqual({ type: 'url', url: new URL(IMAGE_URL) });
	});

	test('returns invalid_output with the usage when the output breaks the schema', async () => {
		const model = mockVisionModel({ text: answer([{ content: 'not inlines', type: 'paragraph' }]) });

		const result = await pageToBlocks({ imageUrl: IMAGE_URL, model, page: 1 });

		expect(result.error?.code).toBe('invalid_output');
		expect(result.error?.usage).toMatchObject(usage);
	});

	test('returns invalid_output when the output is not JSON', async () => {
		const result = await pageToBlocks({ imageUrl: IMAGE_URL, model: mockVisionModel({ text: 'Sorry, I cannot read it.' }), page: 1 });

		expect(result.error?.code).toBe('invalid_output');
	});

	test('returns provider_error when the call fails', async () => {
		const result = await pageToBlocks({ imageUrl: IMAGE_URL, model: mockVisionModel({ error: new Error('rate limited') }), page: 1 });

		expect(result.error?.code).toBe('provider_error');
	});

	test('rejects non-https URLs and invalid pages before calling the model', async () => {
		const model = mockVisionModel({ text: answer([]) });

		const result = await pageToBlocks({ imageUrl: 'http://bucket.test/page.png', model, page: 0 });

		expect(result.error?.code).toBe('validation_error');
		expect(result.error?.issues).toHaveLength(2);
		expect(model.doGenerateCalls).toHaveLength(0);
	});
});
