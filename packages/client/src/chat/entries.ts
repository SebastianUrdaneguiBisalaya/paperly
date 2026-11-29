/**
 * One shape for every message the chat shows: the stored history and the
 * messages streaming with `useChat` become {@link ChatEntry}s, so the UI
 * renders both the same way.
 *
 * @module
 */

import { getToolName, isToolUIPart, type UIMessage } from 'ai';
import { z } from 'zod';
import type { ChatMessage } from './conversations';
import { type ChatSelection, chatSelectionSchema } from './selection-schema';

/** A source an answer cites as `[number]`. */
export interface ChatCitation {
	readonly blockIds: readonly string[];
	readonly documentId: string;
	readonly documentName: string;
	readonly number: number;
	readonly page: number;
}

/** What a report tool call did. */
export type ReportActionKind = 'create' | 'revise' | 'list';

/** A report tool call of the agent. */
export interface ReportAction {
	/** Why it failed; `null` otherwise. */
	readonly error: string | null;
	readonly kind: ReportActionKind;
	/** The report created or revised; `null` while running, when failed, or when listing. */
	readonly reportId: string | null;
	/** The generation or revision run; `null` when not started. */
	readonly runId: string | null;
	readonly state: 'running' | 'done' | 'failed';
	/** A token to follow `runId` in realtime; only while streaming (never stored). */
	readonly token: string | null;
}

/** One part of a message, in order. */
export type ChatEntryPart = { readonly text: string; readonly type: 'text' } | { readonly action: ReportAction; readonly type: 'report' };

/** A message as the chat shows it. */
export interface ChatEntry {
	/** The cited sources by number. */
	readonly citations: ReadonlyMap<number, ChatCitation>;
	readonly id: string;
	readonly parts: readonly ChatEntryPart[];
	readonly role: 'user' | 'assistant';
	/** What a question was about, selected in the viewer, in order; empty otherwise. */
	readonly selections: readonly ChatSelection[];
}

/** The metadata of a `useChat` user message: the selections it was sent with. */
const messageMetadataSchema = z.object({ selections: z.array(chatSelectionSchema).readonly().optional() });

const REPORT_TOOLS: Readonly<Record<string, ReportActionKind>> = { createReport: 'create', listReports: 'list', reviseReport: 'revise' };

/** The result of `createReport` / `reviseReport`; stored results have no `token`. */
const reportOutputSchema = z.union([
	z.object({ ok: z.literal(true), reportId: z.string(), runId: z.string(), token: z.string().optional() }),
	z.object({ error: z.string(), ok: z.literal(false) }),
	// `listReports` answers with the reports it found.
	z.object({ ok: z.literal(true), reports: z.array(z.object({ id: z.string() })) }),
]);

/** The numbered sources the server writes before an answer (`data-sources`). */
const sourcesSchema = z.array(z.object({ blockIds: z.array(z.string()), documentId: z.string(), documentName: z.string(), number: z.number(), page: z.number() }));

type Untyped = Parameters<z.ZodType['safeParse']>[0];

/** A report action from a tool's name, state and result; `null` for other tools. */
function toReportAction(toolName: string, state: ReportAction['state'], output: Untyped, error: string | null): ReportAction | null {
	const kind = REPORT_TOOLS[toolName];
	if (!kind) return null;
	const base = { error, kind, reportId: null, runId: null, state, token: null };
	if (state !== 'done') return base;
	const parsed = reportOutputSchema.safeParse(output);
	if (!parsed.success) return { ...base, error: 'Unexpected tool result.', state: 'failed' };
	const result = parsed.data;
	if (!result.ok) return { ...base, error: result.error, state: 'failed' };
	if ('reports' in result) return base;
	return { ...base, reportId: result.reportId, runId: result.runId, token: result.token ?? null };
}

/** A stored message as a chat entry; its citations come from the database. */
export function fromStoredMessage(message: ChatMessage): ChatEntry {
	const parts = message.parts.flatMap((part): ChatEntryPart[] => {
		if (part.type === 'text') return [{ text: part.text, type: 'text' }];
		const action = toReportAction(part.toolName, part.error === null ? 'done' : 'failed', part.output, part.error);
		return action ? [{ action, type: 'report' }] : [];
	});
	const citations = new Map(
		message.citations.map(citation => [
			citation.position,
			{ blockIds: citation.blockIds, documentId: citation.documentId, documentName: citation.documentName, number: citation.position, page: citation.page },
		])
	);
	return { citations, id: message.id, parts: parts.length > 0 ? parts : [{ text: message.content, type: 'text' }], role: message.role, selections: message.selections };
}

/** A `useChat` message as a chat entry; its citations come from the `data-sources` part. */
export function fromUIMessage(message: UIMessage): ChatEntry {
	const citations = new Map<number, ChatCitation>();
	const parts: ChatEntryPart[] = [];
	for (const part of message.parts) {
		if (part.type === 'text') {
			// Consecutive text parts are one paragraph flow.
			const last = parts.at(-1);
			if (last?.type === 'text') parts[parts.length - 1] = { text: last.text + part.text, type: 'text' };
			else parts.push({ text: part.text, type: 'text' });
		} else if (part.type === 'data-sources') {
			const sources = sourcesSchema.safeParse(part.data);
			if (sources.success) for (const source of sources.data) citations.set(source.number, source);
		} else if (isToolUIPart(part)) {
			const state = part.state === 'output-available' ? 'done' : part.state === 'output-error' || part.state === 'output-denied' ? 'failed' : 'running';
			const action = toReportAction(getToolName(part), state, part.state === 'output-available' ? part.output : null, part.state === 'output-error' ? (part.errorText ?? null) : null);
			if (action) parts.push({ action, type: 'report' });
		}
	}
	// The server sends every retrieved source first; keep the ones the answer cites.
	const cited = citedNumbers(parts.flatMap(part => (part.type === 'text' ? [part.text] : [])).join(''));
	const citedSources = new Map([...citations].filter(([number]) => cited.has(number)));
	const metadata = messageMetadataSchema.safeParse(message.metadata ?? {});
	const selections = metadata.success ? (metadata.data.selections ?? []) : [];
	return { citations: citedSources, id: message.id, parts, role: message.role === 'user' ? 'user' : 'assistant', selections };
}

/** The numbers of the `[n]` and `[n, m]` citations of a text. */
export function citedNumbers(text: string): ReadonlySet<number> {
	const numbers = new Set<number>();
	for (const match of text.matchAll(CITATION_PATTERN)) for (const number of (match[1] ?? '').split(',')) numbers.add(Number(number.trim()));
	return numbers;
}

/** `[n]` or `[n, m, ...]` not followed by a link target. */
const CITATION_PATTERN = /\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g;

/** The `href` that marks a citation link in an answer's Markdown. */
export const CITATION_HREF_PREFIX = '#cite-';

/**
 * Turns the `[n]` and `[n, m]` citations of an answer into Markdown links
 * (`[n](#cite-n)`), so the renderer can show each one as a citation. Numbers
 * that are not cited sources are left as text.
 *
 * @param text - The answer's Markdown.
 * @param citations - The cited sources by number.
 */
export function linkCitations(text: string, citations: ReadonlyMap<number, ChatCitation>): string {
	return text.replace(CITATION_PATTERN, (match, numbers: string) => {
		const list = numbers.split(',').map(number => Number(number.trim()));
		if (!list.every(number => citations.has(number))) return match;
		return list.map(number => `[${number}](${CITATION_HREF_PREFIX}${number})`).join('');
	});
}

/** The citation number of a link `href`, or `null` when it is not a citation. */
export function citationNumber(href: string | undefined): number | null {
	if (!href?.startsWith(CITATION_HREF_PREFIX)) return null;
	const number = Number(href.slice(CITATION_HREF_PREFIX.length));
	return Number.isInteger(number) ? number : null;
}
