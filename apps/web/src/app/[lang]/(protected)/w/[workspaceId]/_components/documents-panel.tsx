'use client';

import { DOCUMENT_CONTENT_TYPES, dismissRejections, meQuery, useAddDocuments, useFileRejections } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@paperly/ui/components/alert';
import { Button } from '@paperly/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { AlertCircleIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useDropzone } from 'react-dropzone';
import { formatMegabytes } from '../../../_lib/format-bytes';

/** `react-dropzone`'s `accept`: the document content types with their extension. */
const ACCEPT = Object.fromEntries(DOCUMENT_CONTENT_TYPES.map(type => [type, ['.pdf']]));

interface DocumentsPanelProps {
	/** What the panel shows: the open tabs and the viewer, or the document picker. */
	readonly children: ReactNode;
	readonly workspaceId: string;
}

/**
 * The documents panel of the workspace: PDFs dropped anywhere on it are
 * uploaded (their progress shows in the upload toasts); files the plan does
 * not allow are explained before any request.
 */
export function DocumentsPanel({ children, workspaceId }: DocumentsPanelProps) {
	const { t } = useTranslation();
	const { add } = useAddDocuments(workspaceId);
	const { getInputProps, getRootProps, isDragActive } = useDropzone({
		accept: ACCEPT,
		noClick: true,
		noKeyboard: true,
		onDrop: (accepted, rejected) => add([...accepted, ...rejected.map(rejection => rejection.file)]),
	});

	return (
		<div {...getRootProps({ className: 'relative flex h-full min-h-0 flex-col outline-none' })}>
			<input {...getInputProps()} />
			<div className='flex flex-col gap-3 empty:hidden [&:not(:empty)]:p-3'>
				<FileRejections workspaceId={workspaceId} />
			</div>
			<div className='flex min-h-0 flex-1 flex-col'>{children}</div>
			{isDragActive ? (
				<div className='pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-xl border-2 border-primary border-dashed bg-background/80 font-medium text-sm'>
					{t('app.documents.dropHere')}
				</div>
			) : null}
		</div>
	);
}

/** Explains the files of the last pick that were not uploaded. */
function FileRejections({ workspaceId }: { readonly workspaceId: string }) {
	const { i18n, t } = useTranslation();
	const rejections = useFileRejections(workspaceId);
	const { data: me } = useQuery(meQuery());
	if (rejections.length === 0) return null;

	const size = formatMegabytes(me?.plan?.maxBytesPerFile ?? 0, i18n.language);
	const max = me?.plan?.maxDocuments ?? 0;
	return (
		<Alert variant='destructive'>
			<AlertCircleIcon />
			<AlertTitle>{t('app.documents.rejected.title', { count: rejections.length })}</AlertTitle>
			<AlertDescription>
				<ul>
					{rejections.map(rejection => (
						<li key={rejection.name}>{t(`app.documents.rejected.${rejection.reason}`, { max, name: rejection.name, size })}</li>
					))}
				</ul>
			</AlertDescription>
			<AlertAction>
				<Button onClick={() => dismissRejections(workspaceId)} size='sm' variant='ghost'>
					{t('app.documents.rejected.dismiss')}
				</Button>
			</AlertAction>
		</Alert>
	);
}
