'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback } from 'react';

/** The open report and how to open another one. */
export interface OpenReport {
	/** The report open in the editor page; `null` elsewhere. */
	readonly activeId: string | null;
	/** Opens a report in the editor page; `null` goes back to the workspace. */
	readonly open: (reportId: string | null) => void;
}

/**
 * Opens reports in the report editor page.
 *
 * @param workspaceId - The workspace of the report.
 */
export function useOpenReport(workspaceId: string): OpenReport {
	const params = useParams();
	const router = useRouter();
	const activeId = typeof params.reportId === 'string' ? params.reportId : null;

	const open = useCallback((reportId: string | null) => router.push(reportId ? `/w/${workspaceId}/reports/${reportId}` : `/w/${workspaceId}`), [router, workspaceId]);
	return { activeId, open };
}
