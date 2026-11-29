/**
 * `generate-report`: writes a report about its title from its selected
 * documents (those processed by then) (`@paperly/rag` retrieval + `@paperly/report` generation) and, for
 * a report asked from the chat, from its conversation (a digest of the
 * messages, and the chunks they cited as the first sources), and
 * stores it as version 1 (`ai_generate`). PDFs are exported per version.
 *
 * @module
 */

import { languageModel, selectModel } from '@paperly/ai';
import { recordUsage } from '@paperly/billing';
import { MAX_TOP_K, searchWorkspace } from '@paperly/rag';
import { conversationDigest, mergeSources, generateReport as writeReport } from '@paperly/report';
import type { ReportDocument } from '@paperly/report-blocks';
import { AbortTaskRunError, logger, schemaTask } from '@trigger.dev/sdk';
import { generateReportPayloadSchema } from '../contracts';
import { REPORT_MACHINE, REPORT_MAX_DURATION, reportConcurrency } from '../limits';
import { orThrow, recordModelUsage } from '../shared/services';
import { loadConversationContext, loadReport, type ReportRecord, saveFirstVersion, setReportStatus } from './repository';

/**
 * Safe to retry: a report that already has version 1 is not generated (and
 * paid for) again, and version 1 is stored together with the report's current
 * version pointer. The report is `failed` once every attempt has failed.
 */
export const generateReport = schemaTask({
	concurrency: reportConcurrency,
	id: 'generate-report',
	machine: REPORT_MACHINE,
	maxDuration: REPORT_MAX_DURATION,
	onFailure: async ({ payload }) => {
		await setReportStatus(payload.reportId, 'failed');
	},
	run: async ({ reportId }) => {
		const report = await loadReport(reportId);
		if (!report) throw new AbortTaskRunError(`Report ${reportId} not found.`);
		if (report.currentVersionId) return { blocks: null, versionId: report.currentVersionId };

		const content = await generateContent(report);
		const versionId = await saveFirstVersion(report, content);
		return { blocks: content.blocks.length, versionId };
	},
	schema: generateReportPayloadSchema,
});

/** Retrieves the sources, writes the content and records the usage. */
async function generateContent(report: ReportRecord): Promise<ReportDocument> {
	await setReportStatus(report.id, 'generating');

	const found = await searchWorkspace({ documentIds: report.documentIds, query: report.title, topK: MAX_TOP_K, workspaceId: report.workspaceId });
	if (!found.ok) {
		if (found.error.code === 'validation_error') throw new AbortTaskRunError(found.error.message);
		throw found.error;
	}
	const { cost, provider, results } = found.data;
	const recorded = await recordUsage({ cost, feature: 'embedding', provider, userId: report.userId, workspaceId: report.workspaceId });
	if (!recorded.ok) logger.error('Could not record the query embedding usage', { error: recorded.error.message, reportId: report.id });

	const conversation = report.conversationId ? await loadConversationContext(report.conversationId) : null;
	const sources = mergeSources(conversation?.cited ?? [], results);
	if (sources.length === 0) throw new AbortTaskRunError('The selected documents have no indexed content to write the report from.');

	const catalog = orThrow(await selectModel('structured_output'));
	const model = orThrow(languageModel(catalog));
	const digest = conversation ? conversationDigest(conversation.messages) : '';
	const written = await writeReport({ model, sources, title: report.title, ...(digest ? { conversation: digest } : {}) });
	const usage = written.ok ? written.data.usage : written.error.usage;
	if (usage) await recordModelUsage(report, catalog, usage, 'report');
	if (!written.ok) {
		if (written.error.code === 'validation_error') throw new AbortTaskRunError(written.error.message);
		throw written.error;
	}

	return written.data.content;
}
