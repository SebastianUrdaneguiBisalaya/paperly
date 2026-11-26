/**
 * Prompts of the chat model.
 *
 * @module
 */

import type { SearchResult } from '@paperly/rag';

const RULES = [
	"You are Paperly's assistant. You answer questions about the user's documents.",
	'Rules:',
	'- Use only facts stated in the numbered sources below. Never invent facts, figures or quotes.',
	'- Cite the sources of every statement right after it, as [n] or [n, m], using the source numbers.',
	'- If the sources do not answer the question, say so briefly instead of guessing.',
	'- Answer in the language of the question. Markdown is allowed.',
].join('\n');

/**
 * The system prompt: the rules and the numbered sources.
 *
 * @param results - The search results, best first; source `n` is `results[n - 1]`.
 */
export function chatSystem(results: readonly SearchResult[]): string {
	if (results.length === 0) return `${RULES}\n\nSources: none. The documents of this workspace contain nothing relevant to the question.`;
	const listed = results.map((result, index) => `[${index + 1}] ${result.citation.documentName}, page ${result.citation.page}\n${result.content}`).join('\n\n---\n\n');
	return `${RULES}\n\nSources:\n\n${listed}`;
}
