/**
 * Report tools of the chat agent: list the workspace's reports, create a
 * report (optionally from the conversation) and revise one. They trigger
 * `generate-report` and `revise-report` through `@paperly/reports`; their
 * results reach the client with the run and a token to follow its progress,
 * while the model only sees what it needs to answer.
 *
 * @module
 */

import type { WorkspaceAccess } from '@paperly/auth';
import { createReport, listReports, MAX_INSTRUCTION_CHARS, type ReportsError, requestRevision } from '@paperly/reports';
import { type ToolSet, tool } from 'ai';
import { z } from 'zod';

/** Reports listed to the model. */
export const LISTED_REPORTS = 20;

/** The message the model gets for an internal failure; details are only logged. */
const TOOL_ERROR_MESSAGE = 'The action failed. Tell the user to try again.';

/** A started report action, as the client receives it. */
export interface StartedReportAction {
	readonly ok: true;
	readonly reportId: string;
	/** The `generate-report` or `revise-report` run, to follow with `token`. */
	readonly runId: string;
	readonly title?: string;
	readonly token: string;
}

/** A failed report action, safe to show. */
export interface FailedReportAction {
	readonly error: string;
	readonly ok: false;
}

/** Instructions for the model when the report tools are available. */
export const REPORT_TOOLS_RULES = [
	'Report tools:',
	'- When the user asks for a report, call `createReport` with a short title of what it covers; set `fromConversation` when it should include what was discussed here.',
	'- When the user asks to change an existing report, call `listReports` if you do not know its id, then `reviseReport` with a precise instruction.',
	'- After `createReport`, tell the user briefly that the report is being written; never invent its content.',
	'- After `reviseReport`, tell the user briefly that the change is being written and that they can accept or reject it in the report panel; never invent its content.',
].join('\n');

/**
 * The report tools for one question of a conversation: reports are created
 * and revised from the documents the question is about.
 *
 * @param access - From `requireWorkspaceAccess`; the caller must hold `reports:write`.
 * @param conversationId - The conversation the tools are used in.
 * @param documentIds - The question's documents, already checked against the workspace.
 */
export function reportTools(access: WorkspaceAccess, conversationId: string, documentIds: readonly string[]): ToolSet {
	return {
		createReport: tool({
			description: 'Creates a report about a topic from the documents the user has open, written in the background.',
			execute: async ({ fromConversation, title }): Promise<StartedReportAction | FailedReportAction> => {
				const created = await createReport(access, { documentIds: [...documentIds], title, ...(fromConversation ? { conversationId } : {}) });
				if (!created.ok) return failed(created.error);
				return { ok: true, reportId: created.data.report.id, runId: created.data.runId, title: created.data.report.title, token: created.data.token };
			},
			inputSchema: z.object({
				fromConversation: z.boolean().describe('Whether the report covers what was discussed in this conversation.'),
				title: z.string().trim().min(1).max(300).describe('The report title, which is also its topic.'),
			}),
			toModelOutput: ({ output }) => ({ type: 'json', value: output.ok ? { reportId: output.reportId, status: 'generating', title: output.title ?? null } : { error: output.error } }),
		}),
		listReports: tool({
			description: "Lists the workspace's most recent reports with their id, title and status.",
			execute: async () => {
				const listed = await listReports(access, { limit: LISTED_REPORTS });
				if (!listed.ok) return failed(listed.error);
				return { ok: true, reports: listed.data.items.map(report => ({ id: report.id, status: report.status, title: report.title })) };
			},
			inputSchema: z.object({}),
		}),
		reviseReport: tool({
			description: 'Proposes a change to an existing report from an instruction, written in the background; the user accepts or rejects it in the report panel.',
			execute: async ({ instruction, reportId }): Promise<StartedReportAction | FailedReportAction> => {
				const started = await requestRevision(access, reportId, { baseVersion: null, documentIds, instruction, selection: [] }, 'chat');
				if (!started.ok) return failed(started.error);
				return { ok: true, reportId, runId: started.data.runId, token: started.data.token };
			},
			inputSchema: z.object({
				instruction: z.string().trim().min(1).max(MAX_INSTRUCTION_CHARS).describe('What to change, precisely.'),
				reportId: z.string().describe('The id of the report, from `listReports`.'),
			}),
			toModelOutput: ({ output }) => ({ type: 'json', value: output.ok ? { reportId: output.reportId, status: 'revising' } : { error: output.error } }),
		}),
	};
}

/** Safe messages for the model and the client; internal failures are logged. */
function failed(error: ReportsError): FailedReportAction {
	if (error.code === 'quota_exceeded' || error.code === 'not_found' || error.code === 'conflict') return { error: error.message, ok: false };
	console.error('[chat] A report tool failed.', error);
	return { error: TOOL_ERROR_MESSAGE, ok: false };
}
