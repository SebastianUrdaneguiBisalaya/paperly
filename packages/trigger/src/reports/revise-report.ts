/**
 * `revise-report`: the AI changes an existing report from an instruction by
 * returning block operations (`@paperly/report`), with a context sized to the
 * instruction: the outline, the selected blocks, the version log and sources
 * retrieved with the instruction from the revision's documents. Operations are published to
 * `revisionStream` as they are written, then stored: the revision, from the editor
 * or the chat, waits for accept or reject.
 *
 * @module
 */

import { languageModel, selectModel } from '@paperly/ai';
import { recordUsage } from '@paperly/billing';
import { searchWorkspace } from '@paperly/rag';
import { reviseReport as writeOperations } from '@paperly/report';
import { AbortTaskRunError, logger, schemaTask } from '@trigger.dev/sdk';
import { reviseReportPayloadSchema, revisionStream } from '../contracts';
import { REPORT_MACHINE, REPORT_MAX_DURATION, reportConcurrency } from '../limits';
import { orThrow, recordModelUsage } from '../shared/services';
import { failRevision, loadRevision, loadVersionLog, saveRevisionOperations } from './repository';

/** Sources retrieved with the instruction. */
const REVISION_SOURCES = 8;

/**
 * Runs once (`maxAttempts: 1`): a retry would publish the operations to the
 * stream again and pay for the model call twice. A failed run marks the
 * revision `failed`; a revision that already left `generating` is not run again.
 */
export const reviseReport = schemaTask({
	concurrency: reportConcurrency,
	id: 'revise-report',
	machine: REPORT_MACHINE,
	maxDuration: REPORT_MAX_DURATION,
	onFailure: async ({ payload }) => {
		await failRevision(payload.revisionId, 'The revision could not be completed. Please try again.');
	},
	retry: { maxAttempts: 1 },
	run: async ({ revisionId }) => {
		const revision = await loadRevision(revisionId);
		if (!revision) throw new AbortTaskRunError(`Revision ${revisionId} not found.`);
		if (revision.status !== 'generating') return { operations: null, status: revision.status };
		const owner = { id: revision.id, userId: revision.userId, workspaceId: revision.workspaceId };

		// Reports made before documents were selected, in a workspace that had none, have nothing to search.
		if (revision.documentIds.length === 0) {
			await failRevision(revisionId, 'The report has no documents to revise it from.');
			throw new AbortTaskRunError(`Revision ${revisionId} has no documents.`);
		}
		const found = await searchWorkspace({ documentIds: revision.documentIds, query: revision.instruction, topK: REVISION_SOURCES, workspaceId: revision.workspaceId });
		if (!found.ok) throw found.error;
		const recorded = await recordUsage({ cost: found.data.cost, feature: 'embedding', provider: found.data.provider, userId: revision.userId, workspaceId: revision.workspaceId });
		if (!recorded.ok) logger.error('Could not record the query embedding usage', { error: recorded.error.message, revisionId });

		const catalog = orThrow(await selectModel('structured_output'));
		const model = orThrow(languageModel(catalog));
		const revised = await writeOperations({
			document: revision.baseContent,
			instruction: revision.instruction,
			model,
			onEvent: async event => {
				await revisionStream.append(event);
			},
			selection: revision.selection,
			sources: found.data.results,
			versionLog: await loadVersionLog(revision.reportId),
		});
		const usage = revised.ok ? revised.data.usage : revised.error.usage;
		if (usage) await recordModelUsage(owner, catalog, usage, 'report');
		if (!revised.ok) {
			if (revised.error.code === 'invalid_output') {
				await failRevision(revisionId, 'The AI could not produce a valid change for this instruction.');
				throw new AbortTaskRunError(revised.error.message);
			}
			throw revised.error;
		}

		const { operations } = revised.data;
		await saveRevisionOperations(revisionId, operations);
		return { operations: operations.length, status: 'ready' };
	},
	schema: reviseReportPayloadSchema,
});
