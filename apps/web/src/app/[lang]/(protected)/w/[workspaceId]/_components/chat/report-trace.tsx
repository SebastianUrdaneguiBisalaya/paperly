'use client';

import { followReportRun, type ReportAction, useReportRun } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Spinner } from '@paperly/ui/components/spinner';
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from '@paperly/ui/components/trace';
import { AlertCircleIcon, FileTextIcon } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';
import { useOpenReport } from '../../../../_lib/use-open-report';

/**
 * A report action of the agent. While its run is followed (during the
 * answer's stream), it shows its progress and a toast tells when it ends;
 * once done, a button opens the report in the editor.
 */
export function ReportTrace({ action }: { readonly action: ReportAction }) {
	const { t } = useTranslation();
	const run = useReportRun(action);
	const params = useParams();
	const report = useOpenReport(typeof params.workspaceId === 'string' ? params.workspaceId : '');
	const { kind, reportId, runId, state: actionState, token } = action;

	useEffect(() => {
		if (actionState !== 'done' || !reportId || !runId || !token || kind === 'list') return;
		followReportRun(reportId, { kind: kind === 'create' ? 'generate' : 'revise', runId, token });
	}, [actionState, kind, reportId, runId, token]);

	const failed = action.state === 'failed' || run === 'failed';
	const running = action.state === 'running' || run === 'running';
	const state = failed ? 'failed' : running ? 'running' : 'done';
	const title = t(`app.chat.report.${action.kind}.${state}`);

	if (failed && action.error) {
		return (
			<Trace>
				<TraceCollapsible>
					<TraceCollapsibleTrigger>
						<TraceLine status='error'>
							<TraceIcon>
								<AlertCircleIcon />
							</TraceIcon>
							<TraceTitle>{title}</TraceTitle>
						</TraceLine>
					</TraceCollapsibleTrigger>
					<TraceCollapsibleContent>{action.error}</TraceCollapsibleContent>
				</TraceCollapsible>
			</Trace>
		);
	}
	return (
		<Trace>
			<TraceLine status={failed ? 'error' : running ? 'running' : undefined}>
				<TraceIcon>{running ? <Spinner /> : failed ? <AlertCircleIcon /> : <FileTextIcon />}</TraceIcon>
				<TraceTitle>{title}</TraceTitle>
				{state === 'done' && action.reportId ? (
					<Button onClick={() => report.open(action.reportId)} size='xs' variant='link'>
						{t('app.chat.report.open')}
					</Button>
				) : null}
			</TraceLine>
		</Trace>
	);
}
