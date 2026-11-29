'use client';

import { type FollowedRun, reportQuery, useFollowedReportIds, useReportRunProgress } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { toast } from '@paperly/ui/components/toast';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';

/**
 * Follows the report runs started in this tab (a report created from the
 * "New report" dialog or by the chat, a change the chat asked for) and
 * toasts when they end: a created report or a change ready to review, with
 * an action that opens the report editor. Renders nothing.
 */
export function ReportRunToasts({ workspaceId }: { readonly workspaceId: string }) {
	const reportIds = useFollowedReportIds();
	return reportIds.map(reportId => <ReportRunWatcher key={reportId} reportId={reportId} workspaceId={workspaceId} />);
}

function ReportRunWatcher({ reportId, workspaceId }: { readonly reportId: string; readonly workspaceId: string }) {
	const { t } = useTranslation();
	const router = useRouter();
	const queryClient = useQueryClient();

	const onEnd = useCallback(
		(kind: FollowedRun['kind'], succeeded: boolean) => {
			// A failed change is shown in the chat, and in the editor when it is open.
			if (kind === 'revise' && !succeeded) return;
			if (kind === 'generate' && !succeeded) return void toast.add({ title: t('app.reports.run.createFailed'), type: 'error' });
			const title = queryClient.getQueryData(reportQuery(workspaceId, reportId).queryKey)?.title;
			toast.add({
				actionProps: { children: t('app.reports.run.open'), onClick: () => router.push(`/w/${workspaceId}/reports/${reportId}`) },
				description: title,
				title: kind === 'generate' ? t('app.reports.run.created') : t('app.reports.run.revised'),
				type: 'success',
			});
		},
		[queryClient, reportId, router, t, workspaceId]
	);

	useReportRunProgress(workspaceId, reportId, onEnd);
	return null;
}
