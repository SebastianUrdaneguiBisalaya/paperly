/**
 * An AI SDK mock model for local tests (no network).
 *
 * @module
 */

import { simulateReadableStream } from 'ai';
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

/** A streaming model that answers `text` in chunks of `chunkSize` characters. */
export function mockStreamingModel(text: string, chunkSize = 24): MockLanguageModelV4 {
	const deltas: string[] = [];
	for (let start = 0; start < text.length; start += chunkSize) deltas.push(text.slice(start, start + chunkSize));
	return new MockLanguageModelV4({
		doStream: () =>
			Promise.resolve({
				stream: simulateReadableStream({
					chunks: [
						{ id: 'text-1', type: 'text-start' },
						// `as const` keeps the chunk type a literal, as the stream part union needs.
						...deltas.map(delta => ({ delta, id: 'text-1', type: 'text-delta' as const })),
						{ id: 'text-1', type: 'text-end' },
						{
							finishReason: { raw: undefined, unified: 'stop' },
							type: 'finish',
							usage: {
								inputTokens: { cacheRead: 0, cacheWrite: undefined, noCache: 1200, total: 1200 },
								outputTokens: { reasoning: undefined, text: 300, total: 300 },
							},
						},
					],
				}),
			}),
	});
}
