/**
 * An AI SDK mock model for local tests (no network).
 *
 * @module
 */

import { MockLanguageModelV4 } from 'ai/test';

/** A model that answers `text`, or throws `error`. */
export function mockReportModel(answer: { readonly error: Error } | { readonly text: string }): MockLanguageModelV4 {
	return new MockLanguageModelV4({
		doGenerate: () => {
			if ('error' in answer) return Promise.reject(answer.error);
			return Promise.resolve({
				content: [{ text: answer.text, type: 'text' }],
				finishReason: { raw: undefined, unified: 'stop' },
				usage: {
					inputTokens: { cacheRead: 0, cacheWrite: undefined, noCache: 4000, total: 4000 },
					outputTokens: { reasoning: undefined, text: 600, total: 600 },
				},
				warnings: [],
			});
		},
	});
}
