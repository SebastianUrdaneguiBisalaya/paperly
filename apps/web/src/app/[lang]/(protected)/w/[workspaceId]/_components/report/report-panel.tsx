'use client';

import { type PendingRevision, pendingRevisionQuery, type ReportSummary, reportQuery, useExportReportPdf, useReportRunProgress, versionQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { reportMarkdown } from '@paperly/report-blocks';
import { Alert, AlertDescription } from '@paperly/ui/components/alert';
import { Button } from '@paperly/ui/components/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@paperly/ui/components/empty';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useQuery } from '@tanstack/react-query';
import { AlertCircleIcon, DownloadIcon, XIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Streamdown } from 'streamdown';
import { RevisionReview } from './revision-review';

interface ReportPanelProps {
	readonly onClose: () => void;
	readonly reportId: string;
	readonly workspaceId: string;
}

/**
 * The report open in the workspace view: its generation progress, then a
 * read-only preview of the current version, or the AI change awaiting a
 * decision as a diff. The header exports the version to PDF.
 */
export function ReportPanel({ onClose, reportId, workspaceId }: ReportPanelProps) {
	const { t } = useTranslation();
	const report = useQuery(reportQuery(workspaceId, reportId));
	const running = useReportRunProgress(workspaceId, reportId);

	return (
		<section className='flex h-full min-h-0 flex-col'>
			<header className='flex items-center gap-2 border-b px-3 py-2'>
				<h2 className='min-w-0 flex-1 truncate font-medium text-sm'>{report.data?.title}</h2>
				{report.data?.status === 'ready' && report.data.currentVersionId ? <ExportPdfButton reportId={reportId} versionId={report.data.currentVersionId} workspaceId={workspaceId} /> : null}
				<Button onClick={onClose} size='icon-sm' title={t('app.reports.panel.close')} variant='ghost'>
					<XIcon />
					<span className='sr-only'>{t('app.reports.panel.close')}</span>
				</Button>
			</header>
			<div className='min-h-0 flex-1 overflow-y-auto'>
				{report.isPending ? (
					<PreviewSkeleton />
				) : report.isError ? (
					<Message text={report.error.code === 'not_found' ? t('app.reports.panel.notFound') : t('app.reports.panel.loadFailed')} />
				) : (
					<ReportBody report={report.data} revising={running === 'revise'} workspaceId={workspaceId} />
				)}
			</div>
		</section>
	);
}

interface ReportBodyProps {
	readonly report: ReportSummary;
	readonly revising: boolean;
	readonly workspaceId: string;
}

function ReportBody({ report, revising, workspaceId }: ReportBodyProps) {
	const { t } = useTranslation();
	if (report.status === 'generating' || !report.currentVersionId) {
		if (report.status === 'failed') return <Message text={t('app.reports.panel.failed')} />;
		return (
			<Empty className='h-full'>
				<EmptyHeader>
					<EmptyMedia variant='icon'>
						<Spinner />
					</EmptyMedia>
					<EmptyDescription>{t('app.reports.panel.generating')}</EmptyDescription>
				</EmptyHeader>
			</Empty>
		);
	}
	return <CurrentVersion reportId={report.id} revising={revising} versionId={report.currentVersionId} workspaceId={workspaceId} />;
}

interface CurrentVersionProps {
	readonly reportId: string;
	readonly revising: boolean;
	readonly versionId: string;
	readonly workspaceId: string;
}

/** The current version, or the pending AI change on top of it; a change being written is noticed even without its run token. */
function CurrentVersion({ reportId, revising, versionId, workspaceId }: CurrentVersionProps) {
	const { t } = useTranslation();
	const version = useQuery(versionQuery(workspaceId, reportId, versionId));
	const pending = useQuery(pendingRevisionQuery(workspaceId, reportId));
	useRevisionFailureToast(pending.data);

	if (version.isPending) return <PreviewSkeleton />;
	if (version.isError) return <Message text={t('app.reports.panel.loadFailed')} />;
	const revision = pending.data?.baseVersionId === versionId ? pending.data : null;
	const writing = revising || revision?.status === 'generating';

	return (
		<div className='mx-auto flex w-full max-w-3xl flex-col gap-4 p-4'>
			{writing ? (
				<Alert>
					<Spinner />
					<AlertDescription>{t('app.reports.panel.revising')}</AlertDescription>
				</Alert>
			) : null}
			<p className='text-muted-foreground text-xs'>{t('app.reports.panel.version', { version: version.data.version })}</p>
			{revision?.status === 'ready' ? (
				<RevisionReview base={version.data.content} reportId={reportId} revision={revision} workspaceId={workspaceId} />
			) : (
				<Streamdown>{reportMarkdown(version.data.content)}</Streamdown>
			)}
		</div>
	);
}

/**
 * Tells the user when a revision fails while the panel is open. A failure
 * already there when the panel opens is old news and is not shown again.
 */
function useRevisionFailureToast(revision: PendingRevision | null | undefined) {
	const { t } = useTranslation();
	const seen = useRef<string | null | undefined>(undefined);

	useEffect(() => {
		if (revision === undefined) return;
		const failedId = revision?.status === 'failed' ? revision.id : null;
		if (seen.current !== undefined && failedId !== null && failedId !== seen.current) toast.add({ title: t('app.reports.revision.failed'), type: 'error' });
		if (seen.current === undefined || failedId !== null) seen.current = failedId;
	}, [revision, t]);
}

interface ExportPdfButtonProps {
	readonly reportId: string;
	readonly versionId: string;
	readonly workspaceId: string;
}

/** Exports the current version; a toast offers the download when the PDF is ready. */
function ExportPdfButton({ reportId, versionId, workspaceId }: ExportPdfButtonProps) {
	const { t } = useTranslation();
	const exportPdf = useExportReportPdf(workspaceId, reportId);

	const start = () =>
		exportPdf.mutate(versionId, {
			onError: () => toast.add({ title: t('app.reports.panel.exportFailed'), type: 'error' }),
			onSuccess: ({ url }) =>
				toast.add({
					actionProps: { children: t('app.reports.panel.download'), onClick: () => window.location.assign(url) },
					title: t('app.reports.panel.exportReady'),
					type: 'success',
				}),
		});

	return (
		<Button disabled={exportPdf.isPending} onClick={start} size='sm' variant='outline'>
			{exportPdf.isPending ? <Spinner /> : <DownloadIcon />}
			{t('app.reports.panel.exportPdf')}
		</Button>
	);
}

function Message({ text }: { readonly text: string }) {
	return (
		<div className='p-4'>
			<Alert variant='destructive'>
				<AlertCircleIcon />
				<AlertDescription>{text}</AlertDescription>
			</Alert>
		</div>
	);
}

/** A title and paragraphs, the shape of a report. */
function PreviewSkeleton() {
	return (
		<div className='mx-auto flex w-full max-w-3xl flex-col gap-3 p-4'>
			<Skeleton className='h-6 w-2/3' />
			<Skeleton className='h-4 w-full' />
			<Skeleton className='h-4 w-full' />
			<Skeleton className='h-4 w-4/5' />
		</div>
	);
}
