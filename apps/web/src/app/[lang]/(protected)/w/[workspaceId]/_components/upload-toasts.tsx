'use client';

import { type DocumentUploadItem, type ProcessingStage, useDocumentUploads, useRemoveUpload, useUploadProcessing } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from '@paperly/ui/components/attachment';
import { Progress } from '@paperly/ui/components/progress';
import { Spinner } from '@paperly/ui/components/spinner';
import { createToastManager, Toast, ToastContent, ToastPortal, ToastProvider, ToastViewport, useToastManager } from '@paperly/ui/components/toast';
import { AlertCircleIcon, CheckIcon, FileTextIcon, XIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** What an upload toast shows: the upload and its processing stage. */
interface UploadToastData {
	readonly item: DocumentUploadItem;
	readonly stage: ProcessingStage | null;
}

/** The upload toasts have their own manager, so the app's toasts keep their usual look. */
const uploadToasts = createToastManager<UploadToastData>();

/** How long a finished upload stays on screen (ms). */
const DONE_TIMEOUT = 4000;

/** Enough for a batch of uploads to stay visible in the stack. */
const TOAST_LIMIT = 10;

interface UploadToastsProps {
	/** Called once a document is uploaded (and while it is processed), e.g. to open its tab. */
	readonly onUploaded: (documentId: string) => void;
	readonly workspaceId: string;
}

/**
 * The uploads of the workspace as toasts in the bottom-right corner, one per
 * file: the progress while uploading, the processing stage, then done or
 * failed. An uploaded document is handed to `onUploaded` once, when its
 * processing starts; a finished toast closes on its own, a failed one stays
 * until it is dismissed.
 */
export function UploadToasts({ onUploaded, workspaceId }: UploadToastsProps) {
	const uploads = useDocumentUploads(workspaceId);
	return (
		<ToastProvider limit={TOAST_LIMIT} toastManager={uploadToasts}>
			{uploads.map(item => (
				<UploadWatcher item={item} key={item.id} onUploaded={onUploaded} />
			))}
			<ToastPortal>
				<ToastViewport>
					<UploadToastList />
				</ToastViewport>
			</ToastPortal>
		</ToastProvider>
	);
}

interface UploadWatcherProps {
	readonly item: DocumentUploadItem;
	readonly onUploaded: (documentId: string) => void;
}

/**
 * Follows one upload while it is in the queue and keeps its toast in sync.
 * It lives outside the toast, so the processing is followed even when the
 * toast is hidden in the stack. Renders nothing.
 */
function UploadWatcher({ item, onUploaded }: UploadWatcherProps) {
	const remove = useRemoveUpload();
	const { stage } = useUploadProcessing(item);
	const { documentId, id, state } = item;

	useEffect(() => {
		// Adding with the same id updates the toast in place; it leaves the queue once its toast is gone.
		uploadToasts.add({ data: { item, stage }, id, onRemove: () => remove(id), timeout: state === 'done' ? DONE_TIMEOUT : 0 });
	}, [id, item, remove, stage, state]);

	// Removed from the queue (e.g. cancelled): its toast closes.
	useEffect(() => () => uploadToasts.close(id), [id]);

	// Opened once, while it is processed: its tab shows the progress until it is ready.
	const handed = useRef(false);
	useEffect(() => {
		if (handed.current || state !== 'processing' || documentId === null) return;
		handed.current = true;
		onUploaded(documentId);
	}, [documentId, onUploaded, state]);

	return null;
}

function UploadToastList() {
	const { toasts } = useToastManager<UploadToastData>();
	return toasts.map(toast =>
		toast.data ? (
			<Toast key={toast.id} toast={toast}>
				<ToastContent className='p-1'>
					<UploadAttachment item={toast.data.item} stage={toast.data.stage} />
				</ToastContent>
			</Toast>
		) : null
	);
}

/** One upload: its progress while uploading, its processing stage, then done or failed. */
function UploadAttachment({ item, stage }: UploadToastData) {
	const { t } = useTranslation();
	const remove = useRemoveUpload();

	const description =
		item.state === 'uploading'
			? t('app.documents.upload.uploading', { percent: item.percent })
			: item.state === 'processing'
				? t(`app.documents.upload.stage.${stage ?? 'queued'}`)
				: item.state === 'done'
					? t('app.documents.upload.done')
					: t(`app.documents.upload.failure.${item.failure ?? 'upload_failed'}`);

	return (
		<Attachment className='w-full border-0 bg-transparent' state={item.state}>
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
