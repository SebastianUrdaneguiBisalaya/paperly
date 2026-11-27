'use client';

import { useExportReportPdf } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { DownloadIcon } from 'lucide-react';

export interface ExportPdfButtonProps {
	readonly reportId: string;
	readonly versionId: string;
	readonly workspaceId: string;
}

/** Exports the current version; a toast offers the download when the PDF is ready. */
export function ExportPdfButton({ reportId, versionId, workspaceId }: ExportPdfButtonProps) {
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
