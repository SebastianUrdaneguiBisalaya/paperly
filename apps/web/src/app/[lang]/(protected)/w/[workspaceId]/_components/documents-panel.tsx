'use client';

import {
	DOCUMENT_CONTENT_TYPES,
	type DocumentUploadItem,
	dismissRejections,
	documentsQuery,
	meQuery,
	useAddDocuments,
	useDocumentUploads,
	useFileRejections,
	useRemoveUpload,
	useUploadProcessing,
} from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@paperly/ui/components/alert';
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentGroup, AttachmentMedia, AttachmentTitle } from '@paperly/ui/components/attachment';
import { Button } from '@paperly/ui/components/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@paperly/ui/components/empty';
import { Progress } from '@paperly/ui/components/progress';
import { Spinner } from '@paperly/ui/components/spinner';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { AlertCircleIcon, CheckIcon, FileTextIcon, UploadIcon, XIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { useDropzone } from 'react-dropzone';
import { formatMegabytes } from '../../../_lib/format-bytes';

/** `react-dropzone`'s `accept`: the document content types with their extension. */
const ACCEPT = Object.fromEntries(DOCUMENT_CONTENT_TYPES.map(type => [type, ['.pdf']]));

interface DocumentsPanelProps {
	/** What the panel shows once the workspace has documents, e.g. the open tabs and the viewer. */
	readonly children?: ReactNode;
	readonly workspaceId: string;
}

/**
 * The documents panel of the workspace: PDFs dropped anywhere on it are
 * uploaded, with the progress of each one; files the plan does not allow are
 * explained before any request. Without documents it shows the empty state.
 */
export function DocumentsPanel({ children, workspaceId }: DocumentsPanelProps) {
	const { t } = useTranslation();
	const { add } = useAddDocuments(workspaceId);
	const { data: documents } = useInfiniteQuery(documentsQuery(workspaceId));
	const uploads = useDocumentUploads(workspaceId);
	const { getInputProps, getRootProps, isDragActive, open } = useDropzone({
		accept: ACCEPT,
		noClick: true,
		noKeyboard: true,
		onDrop: (accepted, rejected) => add([...accepted, ...rejected.map(rejection => rejection.file)]),
	});

	const empty = documents?.pages[0]?.total === 0 && uploads.length === 0;

	return (
		<div {...getRootProps({ className: 'relative flex h-full min-h-0 flex-col outline-none' })}>
			<input {...getInputProps()} />
			<div className='flex flex-col gap-3 empty:hidden [&:not(:empty)]:p-3'>
				<FileRejections workspaceId={workspaceId} />
				{uploads.length > 0 ? (
					<AttachmentGroup>
						{uploads.map(item => (
							<UploadAttachment item={item} key={item.id} />
						))}
					</AttachmentGroup>
				) : null}
			</div>
			{empty ? <DocumentsEmpty onPick={open} /> : <div className='flex min-h-0 flex-1 flex-col'>{children}</div>}
			{isDragActive ? (
				<div className='pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-xl border-2 border-primary border-dashed bg-background/80 font-medium text-sm'>
					{t('app.documents.dropHere')}
				</div>
			) : null}
		</div>
	);
}

/** No documents yet: what can be uploaded and a button to pick files. */
function DocumentsEmpty({ onPick }: { readonly onPick: () => void }) {
	const { i18n, t } = useTranslation();
	const { data: me } = useQuery(meQuery());
	return (
		<Empty className='flex-1'>
			<EmptyHeader>
				<EmptyMedia variant='icon'>
					<FileTextIcon />
				</EmptyMedia>
				<EmptyTitle>{t('app.documents.empty.title')}</EmptyTitle>
				<EmptyDescription>{t('app.documents.empty.description')}</EmptyDescription>
				{me ? (
					<EmptyDescription>
						{t('app.documents.limits', { max: me.plan.maxDocuments, pages: me.plan.maxPagesPerDocument, size: formatMegabytes(me.plan.maxBytesPerFile, i18n.language) })}
					</EmptyDescription>
				) : null}
			</EmptyHeader>
			<EmptyContent>
				<Button onClick={onPick}>
					<UploadIcon />
					{t('app.documents.empty.action')}
				</Button>
			</EmptyContent>
		</Empty>
	);
}

/** Explains the files of the last pick that were not uploaded. */
function FileRejections({ workspaceId }: { readonly workspaceId: string }) {
	const { i18n, t } = useTranslation();
	const rejections = useFileRejections(workspaceId);
	const { data: me } = useQuery(meQuery());
	if (rejections.length === 0) return null;

	const size = formatMegabytes(me?.plan.maxBytesPerFile ?? 0, i18n.language);
	const max = me?.plan.maxDocuments ?? 0;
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

/** One upload: its progress while uploading, its processing stage, then done or failed. */
function UploadAttachment({ item }: { readonly item: DocumentUploadItem }) {
	const { t } = useTranslation();
	const remove = useRemoveUpload();
	const processing = useUploadProcessing(item);

	const description =
		item.state === 'uploading'
			? t('app.documents.upload.uploading', { percent: item.percent })
			: item.state === 'processing'
				? t(`app.documents.upload.stage.${processing.stage ?? 'queued'}`)
				: item.state === 'done'
					? t('app.documents.upload.done')
					: t(`app.documents.upload.failure.${item.failure ?? 'upload_failed'}`);

	return (
		<Attachment className='w-64' state={item.state}>
			<AttachmentMedia>{item.state === 'error' ? <AlertCircleIcon /> : item.state === 'done' ? <CheckIcon /> : item.state === 'processing' ? <Spinner /> : <FileTextIcon />}</AttachmentMedia>
			<AttachmentContent>
				<AttachmentTitle>{item.name}</AttachmentTitle>
				<AttachmentDescription>{description}</AttachmentDescription>
				{item.state === 'uploading' || item.state === 'processing' ? (
					// Indeterminate (`null`) while processing: the run reports stages, not a percentage.
					<Progress aria-label={t('app.documents.upload.progress')} className='mt-1.5' value={item.state === 'uploading' ? item.percent : null} />
				) : null}
			</AttachmentContent>
			<AttachmentActions>
				<AttachmentAction aria-label={t('app.documents.upload.remove')} onClick={() => remove(item.id)}>
					<XIcon />
				</AttachmentAction>
			</AttachmentActions>
		</Attachment>
	);
}
