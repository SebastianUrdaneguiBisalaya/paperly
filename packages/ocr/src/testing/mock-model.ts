/**
 * An AI SDK mock vision model for local tests (no network).
 *
 * @module
 */

import { MockLanguageModelV4 } from 'ai/test';

export const IMAGE_URL = 'https://bucket.test/pages/3.png?X-Amz-Signature=abc';

/** A vision model that accepts https image URLs and answers `text`, or throws `error`. */
export function mockVisionModel(answer: { readonly error: Error } | { readonly text: string }): MockLanguageModelV4 {
	return new MockLanguageModelV4({
		doGenerate: () => {
			if ('error' in answer) return Promise.reject(answer.error);
			return Promise.resolve({
				content: [{ text: answer.text, type: 'text' }],
				finishReason: { raw: undefined, unified: 'stop' },
				usage: {
					inputTokens: { cacheRead: 200, cacheWrite: undefined, noCache: 800, total: 1000 },
					outputTokens: { reasoning: undefined, text: 150, total: 150 },
				},
				warnings: [],
			});
		},
		supportedUrls: { 'image/*': [/^https:\/\//] },
	});
}
