'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { useReportParam } from './use-report-param';

/** The open report and how to open another one. */
export interface OpenReport {
	/** The report open in the editor page or in the report panel; `null` when none is. */
	readonly activeId: string | null;
	/** Opens a report; `null` closes it. */
	readonly open: (reportId: string | null) => void;
}

/**
 * Opens a report where the user is: in the editor page it opens in the
 * editor; elsewhere, in the report panel (`?report=`).
 *
 * @param workspaceId - The workspace of the report.
 */
export function useOpenReport(workspaceId: string): OpenReport {
	const params = useParams();
	const router = useRouter();
	const [panelId, setPanelId] = useReportParam();
	const editingId = typeof params.reportId === 'string' ? params.reportId : null;

	const open = useCallback(
		(reportId: string | null) => {
			if (editingId === null) return void setPanelId(reportId);
			router.push(reportId ? `/w/${workspaceId}/reports/${reportId}` : `/w/${workspaceId}`);
		},
		[editingId, router, setPanelId, workspaceId]
	);
	return { activeId: editingId ?? panelId, open };
}
