/**
 * `export-report-version`: renders a report version to PDF from its stored
 * snapshot (no model call) with `@paperly/report`, uploads it and saves its
 * S3 key on the version. A version already exported is not rendered again.
 *
 * @module
 */

import { REPORT_CONTENT_TYPE, renderReportPdf } from '@paperly/report';
import { reportVersionKey } from '@paperly/storage';
import { AbortTaskRunError, schemaTask } from '@trigger.dev/sdk';
import { exportReportVersionPayloadSchema } from '../contracts';
import { REPORT_MACHINE, REPORT_MAX_DURATION, reportConcurrency } from '../limits';
import { getStorage, orThrow } from '../shared/services';
import { loadVersion, saveVersionFile } from './repository';

/** Safe to retry: the key is deterministic per version, so a retried upload overwrites the previous one. */
export const exportReportVersion = schemaTask({
	concurrency: reportConcurrency,
	id: 'export-report-version',
	machine: REPORT_MACHINE,
	maxDuration: REPORT_MAX_DURATION,
	run: async ({ versionId }) => {
		const version = await loadVersion(versionId);
		if (!version) throw new AbortTaskRunError(`Report version ${versionId} not found.`);
		if (version.storageKey) return { exported: false, storageKey: version.storageKey };

		const pdf = await renderReportPdf(version.content);
		if (!pdf.ok) throw new AbortTaskRunError(`${pdf.error.code}: ${pdf.error.message}`);
		const key = orThrow(reportVersionKey({ reportId: version.reportId, versionId, workspaceId: version.workspaceId }));
		orThrow(await getStorage().put({ body: pdf.data, contentType: REPORT_CONTENT_TYPE, key }));
		await saveVersionFile(versionId, key);
		return { bytes: pdf.data.byteLength, exported: true, storageKey: key };
	},
	schema: exportReportVersionPayloadSchema,
});
