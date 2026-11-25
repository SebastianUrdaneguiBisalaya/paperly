/**
 * `generate-report`: writes a report about its title from the workspace's
 * documents (`@paperly/rag` retrieval + `@paperly/report` generation), renders
 * it to PDF and uploads it to S3.
 *
 * @module
 */

import { languageModel, selectModel } from '@paperly/ai';
import { recordUsage } from '@paperly/billing';
import { MAX_TOP_K, searchWorkspace } from '@paperly/rag';
import { REPORT_CONTENT_TYPE, type ReportContent, renderReportPdf, generateReport as writeReport } from '@paperly/report';
import { reportKey } from '@paperly/storage';
import { AbortTaskRunError, logger, schemaTask } from '@trigger.dev/sdk';
import { z } from 'zod';
import { REPORT_MACHINE, REPORT_MAX_DURATION, reportConcurrency } from '../limits';
import { getStorage, orThrow, recordModelUsage } from '../shared/services';
import { loadReport, type ReportRecord, saveReportContent, saveReportFile, setReportStatus } from './repository';

/** Payload of `generate-report`: IDs only. */
export const generateReportPayloadSchema = z.object({ reportId: z.uuid() });

/**
 * Safe to retry: content saved by a previous attempt is reused instead of
 * generated (and paid for) again, and the PDF key is deterministic, so a
 * retried upload overwrites the previous one. The report is `failed` once
 * every attempt has failed.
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

		const content = report.content ?? (await generateContent(report));

		const pdf = await renderReportPdf(content);
		if (!pdf.ok) throw pdf.error;
		const key = orThrow(reportKey({ reportId, workspaceId: report.workspaceId }));
		orThrow(await getStorage().put({ body: pdf.data, contentType: REPORT_CONTENT_TYPE, key }));
		await saveReportFile(reportId, key);

		return { bytes: pdf.data.byteLength, sections: content.sections.length };
	},
	schema: generateReportPayloadSchema,
});

/** Retrieves the sources, writes the content, records the usage and saves the content. */
async function generateContent(report: ReportRecord): Promise<ReportContent> {
	await setReportStatus(report.id, 'generating');

	const found = await searchWorkspace({ query: report.title, topK: MAX_TOP_K, workspaceId: report.workspaceId });
	if (!found.ok) {
		if (found.error.code === 'validation_error') throw new AbortTaskRunError(found.error.message);
		throw found.error;
	}
	const { cost, provider, results } = found.data;
	const recorded = await recordUsage({ cost, feature: 'embedding', provider, userId: report.userId, workspaceId: report.workspaceId });
	if (!recorded.ok) logger.error('Could not record the query embedding usage', { error: recorded.error.message, reportId: report.id });
	if (results.length === 0) throw new AbortTaskRunError('The workspace has no indexed content to write the report from.');

	const catalog = orThrow(await selectModel('structured_output'));
	const model = orThrow(languageModel(catalog));
	const written = await writeReport({ model, sources: results, title: report.title });
	const usage = written.ok ? written.data.usage : written.error.usage;
	if (usage) await recordModelUsage(report, catalog, usage, 'report');
	if (!written.ok) {
		if (written.error.code === 'validation_error') throw new AbortTaskRunError(written.error.message);
		throw written.error;
	}

	await saveReportContent(report.id, written.data.content);
	return written.data.content;
}
