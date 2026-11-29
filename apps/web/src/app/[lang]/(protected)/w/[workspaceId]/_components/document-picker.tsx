'use client';

import { DOCUMENT_CONTENT_TYPES, type DocumentSummary, documentsQuery, useAddDocuments } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Badge } from '@paperly/ui/components/badge';
import { Button } from '@paperly/ui/components/button';
import { Checkbox } from '@paperly/ui/components/checkbox';
import { Dialog, DialogContent, DialogTitle } from '@paperly/ui/components/dialog';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@paperly/ui/components/input-group';
import { ScrollArea } from '@paperly/ui/components/scroll-area';
import { Spinner } from '@paperly/ui/components/spinner';
import { useInfiniteQuery } from '@tanstack/react-query';
import { FileTextIcon, SearchIcon, UploadIcon } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useLoadMore } from '../../../_lib/use-load-more';

/** `react-dropzone`'s `accept`: the document content types with their extension. */
const ACCEPT = Object.fromEntries(DOCUMENT_CONTENT_TYPES.map(type => [type, ['.pdf']]));

interface DocumentPickerProps {
	/** Called after opening documents or starting uploads, e.g. to close a dialog. */
	readonly onDone?: () => void;
	/** Opens the picked documents as tabs. Uploads open on their own once they are confirmed. */
	readonly onOpen: (documentIds: readonly string[]) => void;
	/** The documents already open; they show as picked. */
	readonly openIds: readonly string[];
	readonly workspaceId: string;
}

/**
 * Chooses what the chat answers from: picks one or several documents of the
 * workspace (searched by name on the server, loaded as the list scrolls) to
 * open as tabs, or uploads new PDFs. Without documents it only offers the upload.
 */
export function DocumentPicker({ onDone, onOpen, openIds, workspaceId }: DocumentPickerProps) {
	const { t } = useTranslation();
	const [query, setQuery] = useState('');
	const q = useDeferredValue(query.trim());
	const documents = useInfiniteQuery(documentsQuery(workspaceId, q));
	const loadMoreRef = useLoadMore(() => void documents.fetchNextPage(), documents.hasNextPage && !documents.isFetchingNextPage);
	const [picked, setPicked] = useState<readonly string[]>([]);
	const { add } = useAddDocuments(workspaceId);
	const { getInputProps, getRootProps, isDragActive, open } = useDropzone({
		accept: ACCEPT,
		noClick: true,
		// The documents panel is a drop zone too (React events bubble through the dialog's portal): a drop here is uploaded once.
		noDragEventsBubbling: true,
		onDrop: (accepted, rejected) => {
			add([...accepted, ...rejected.map(rejection => rejection.file)]);
			onDone?.();
		},
	});

	const items = documents.data?.pages.flatMap(page => page.items) ?? [];
	// No documents at all, not just none matching the search.
	const none = q === '' && documents.data?.pages[0]?.total === 0;
	const toggle = (documentId: string, checked: boolean) => setPicked(current => (checked ? [...current, documentId] : current.filter(id => id !== documentId)));
	const confirm = () => {
		onOpen(picked);
		setPicked([]);
		onDone?.();
	};

	return (
		<div className='flex min-h-0 w-full max-w-md flex-col gap-4'>
			<div className='flex flex-col gap-1 text-center'>
				<h2 className='font-heading font-medium text-lg'>{t('app.documents.picker.title')}</h2>
				<p className='text-muted-foreground text-sm'>{t('app.documents.picker.description')}</p>
			</div>

			{none ? null : (
				<div className='flex min-h-0 flex-col gap-2'>
					<InputGroup>
						<InputGroupAddon>
							<SearchIcon />
						</InputGroupAddon>
						<InputGroupInput aria-label={t('app.documents.picker.search')} onChange={event => setQuery(event.target.value)} placeholder={t('app.documents.picker.search')} value={query} />
					</InputGroup>
					<ScrollArea className='h-64 rounded-lg border'>
						<ul className='flex flex-col p-1'>
							{documents.isPending ? <Spinner className='mx-auto my-4' /> : null}
							{documents.isError ? <li className='p-3 text-center text-destructive text-sm'>{t('app.documents.picker.loadFailed')}</li> : null}
							{documents.isSuccess && items.length === 0 ? <li className='p-3 text-center text-muted-foreground text-sm'>{t('app.documents.picker.noResults')}</li> : null}
							{items.map(document => {
								const isOpen = openIds.includes(document.id);
								return (
									<PickerItem
										checked={isOpen || picked.includes(document.id)}
										disabled={isOpen}
										document={document}
										key={document.id}
										onCheckedChange={checked => toggle(document.id, checked)}
									/>
								);
							})}
							{documents.isFetchingNextPage ? <Spinner className='mx-auto my-2' /> : null}
							<li aria-hidden ref={loadMoreRef} />
						</ul>
					</ScrollArea>
					<Button disabled={picked.length === 0} onClick={confirm}>
						{picked.length > 0 ? t('app.documents.picker.open', { count: picked.length }) : t('app.documents.picker.openDocuments')}
					</Button>
				</div>
			)}

			<div
				{...getRootProps({
					className: `flex flex-col items-center gap-2 rounded-lg border border-dashed p-6 text-center outline-none transition-colors ${isDragActive ? 'border-primary bg-accent' : ''}`,
				})}
			>
				<input {...getInputProps()} />
				{none ? <p className='text-muted-foreground text-sm'>{t('app.documents.picker.empty')}</p> : null}
				<Button onClick={open} variant={none ? 'default' : 'outline'}>
					<UploadIcon />
					{t('app.documents.picker.upload')}
				</Button>
				<p className='text-muted-foreground text-xs'>{t('app.documents.picker.uploadHint')}</p>
			</div>
		</div>
	);
}

interface PickerItemProps {
	readonly checked: boolean;
	/** An open document: shown as picked, it cannot be unpicked here. */
	readonly disabled: boolean;
	readonly document: DocumentSummary;
	readonly onCheckedChange: (checked: boolean) => void;
}

/** A document with its checkbox and its status while it is not ready. */
function PickerItem({ checked, disabled, document, onCheckedChange }: PickerItemProps) {
	const { t } = useTranslation();
	const id = `picker-${document.id}`;
	const busy = document.status === 'uploading' || document.status === 'processing';
	return (
		<li>
			<label className='flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-sm hover:bg-accent has-disabled:cursor-default has-disabled:opacity-60' htmlFor={id}>
				<Checkbox checked={checked} disabled={disabled} id={id} onCheckedChange={value => onCheckedChange(value === true)} />
				<FileTextIcon className='size-4 shrink-0 text-muted-foreground' />
				<span className='flex-1 truncate'>{document.name}</span>
				{busy ? <Spinner aria-label={t(`app.documents.status.${document.status}`)} /> : null}
				{document.status === 'failed' ? <Badge variant='destructive'>{t('app.documents.status.failed')}</Badge> : null}
			</label>
		</li>
	);
}

interface DocumentPickerDialogProps {
	readonly onOpen: (documentIds: readonly string[]) => void;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	readonly openIds: readonly string[];
	readonly workspaceId: string;
}

/** The document picker in a dialog, e.g. from the `+` of the tabs; it closes once documents are opened or uploads start. */
export function DocumentPickerDialog({ onOpen, onOpenChange, open, openIds, workspaceId }: DocumentPickerDialogProps) {
	const { t } = useTranslation();
	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className='flex justify-center'>
				<DialogTitle className='sr-only'>{t('app.documents.picker.title')}</DialogTitle>
				<DocumentPicker onDone={() => onOpenChange(false)} onOpen={onOpen} openIds={openIds} workspaceId={workspaceId} />
			</DialogContent>
		</Dialog>
	);
}
