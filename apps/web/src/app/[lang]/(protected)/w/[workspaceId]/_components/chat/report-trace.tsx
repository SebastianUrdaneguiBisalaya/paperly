'use client';

import { followReportRun, type ReportAction, useReportRun } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Spinner } from '@paperly/ui/components/spinner';
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle } from '@paperly/ui/components/trace';
import { AlertCircleIcon, FileTextIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useReportParam } from '../../../../_lib/use-report-param';

/**
 * A report action of the agent. While its run is followed (during the
 * answer's stream), the report panel follows it too and opens when the run
 * finishes; otherwise a button opens it.
 */
export function ReportTrace({ action }: { readonly action: ReportAction }) {
	const { t } = useTranslation();
	const run = useReportRun(action);
	const [, setReport] = useReportParam();
	const opened = useRef(false);
	const { kind, reportId, runId, state: actionState, token } = action;

	useEffect(() => {
		if (actionState !== 'done' || !reportId || !runId || !token || kind === 'list') return;
		followReportRun(reportId, { kind: kind === 'create' ? 'generate' : 'revise', runId, token });
	}, [actionState, kind, reportId, runId, token]);

	useEffect(() => {
		if (run !== 'done' || !action.reportId || opened.current) return;
		opened.current = true;
		void setReport(action.reportId);
	}, [action.reportId, run, setReport]);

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
					<Button onClick={() => void setReport(action.reportId)} size='xs' variant='link'>
						{t('app.chat.report.open')}
					</Button>
				) : null}
			</TraceLine>
		</Trace>
	);
}
