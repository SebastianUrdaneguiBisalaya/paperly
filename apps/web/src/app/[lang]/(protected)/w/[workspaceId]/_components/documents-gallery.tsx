'use client';

import { type DocumentSummary, documentsQuery, useDeleteDocument, useRetryDocument } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@paperly/ui/components/alert-dialog';
import { Badge } from '@paperly/ui/components/badge';
import { Button } from '@paperly/ui/components/button';
import { Card, CardAction, CardHeader, CardTitle } from '@paperly/ui/components/card';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@paperly/ui/components/drawer';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@paperly/ui/components/empty';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useInfiniteQuery } from '@tanstack/react-query';
import { FilesIcon, FileTextIcon, MoreHorizontalIcon, RotateCcwIcon, TrashIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useDocumentTabs } from '../../../_lib/use-document-tabs';
import { useIsBrowser } from '../../../_lib/use-is-browser';
import { useLoadMore } from '../../../_lib/use-load-more';
import { DocumentViewer } from './document-viewer';

/** Cards of the skeleton, about one row on wide screens. */
const SKELETON_CARDS = 8;

interface DocumentsGalleryProps {
	readonly workspaceId: string;
}

/**
 * Every document of the workspace as a card with its thumbnail, loading more
 * as the gallery scrolls. A card opens the document read-only in a drawer;
 * its menu deletes it, or retries it when its processing failed. Picking
 * documents to chat about and uploading happen on the workspace home.
 */
export function DocumentsGallery({ workspaceId }: DocumentsGalleryProps) {
	const { t } = useTranslation();
	const documents = useInfiniteQuery(documentsQuery(workspaceId));
	// The list is not prefetched on the server, so it shows its skeleton until hydrated (see `useIsBrowser`).
	const isBrowser = useIsBrowser();
	const loadMoreRef = useLoadMore(() => void documents.fetchNextPage(), documents.hasNextPage && !documents.isFetchingNextPage);
	const [viewing, setViewing] = useState<DocumentSummary | null>(null);
	const [deleting, setDeleting] = useState<DocumentSummary | null>(null);
	const retryDocument = useRetryDocument(workspaceId);
	const retry = (document: DocumentSummary) =>
		retryDocument.mutate(document, {
			onError: error => toast.add({ title: t(error.code === 'quota_exceeded' ? 'app.documents.retryQuotaExceeded' : 'app.documents.retryFailed'), type: 'error' }),
		});

	const items = documents.data?.pages.flatMap(page => page.items) ?? [];

	return (
		<div className='mx-auto flex w-full max-w-6xl flex-col gap-6 p-6'>
			<h1 className='font-heading font-medium text-xl'>{t('app.documents.gallery.title')}</h1>
			{!isBrowser || documents.isPending ? (
				<GalleryGrid>
					<CardsSkeleton />
				</GalleryGrid>
			) : documents.isError ? (
				<p className='text-destructive text-sm'>{t('app.documents.loadFailed')}</p>
			) : items.length === 0 ? (
				<Empty>
					<EmptyHeader>
						<EmptyMedia variant='icon'>
							<FilesIcon />
						</EmptyMedia>
						<EmptyTitle>{t('app.documents.gallery.empty.title')}</EmptyTitle>
						<EmptyDescription>{t('app.documents.gallery.empty.description')}</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : (
				<GalleryGrid>
					{items.map(document => (
						<DocumentCard document={document} key={document.id} onDelete={setDeleting} onOpen={setViewing} onRetry={retry} />
					))}
					{documents.isFetchingNextPage ? <CardsSkeleton /> : null}
				</GalleryGrid>
			)}
			<div aria-hidden ref={loadMoreRef} />
			<DocumentDrawer document={viewing} onOpenChange={next => (next ? null : setViewing(null))} workspaceId={workspaceId} />
			<DeleteDocumentDialog document={deleting} onOpenChange={next => (next ? null : setDeleting(null))} workspaceId={workspaceId} />
		</div>
	);
}

function GalleryGrid({ children }: { readonly children: ReactNode }) {
	return <ul className='grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-4'>{children}</ul>;
}

interface DocumentCardProps {
	readonly document: DocumentSummary;
	readonly onDelete: (document: DocumentSummary) => void;
	readonly onOpen: (document: DocumentSummary) => void;
	readonly onRetry: (document: DocumentSummary) => void;
}

/** A document's thumbnail (an icon until it is rendered), its name and its status; `⋯` opens its menu. */
function DocumentCard({ document, onDelete, onOpen, onRetry }: DocumentCardProps) {
	const { t } = useTranslation();
	const busy = document.status === 'uploading' || document.status === 'processing';
	return (
		<li>
			<Card className='gap-0 py-0' size='sm'>
				<button
					className='flex aspect-3/4 items-center justify-center overflow-hidden border-b bg-muted/40 outline-none focus-visible:ring-2 focus-visible:ring-ring'
					onClick={() => onOpen(document)}
					type='button'
				>
					<span className='sr-only'>{t('app.documents.gallery.view', { name: document.name })}</span>
					{document.thumbnailUrl ? (
						// biome-ignore lint/performance/noImgElement: a presigned URL that changes on every fetch, so Next's image optimization would not cache it.
						<img alt='' className='size-full object-cover object-top' loading='lazy' src={document.thumbnailUrl} />
					) : (
						<FileTextIcon className='size-10 text-muted-foreground' />
					)}
				</button>
				<CardHeader className='py-(--card-spacing)'>
					<CardTitle className='truncate text-sm' title={document.name}>
						{document.name}
					</CardTitle>
					<CardAction className='flex items-center gap-1'>
						{busy ? <Spinner aria-label={t(`app.documents.status.${document.status}`)} /> : null}
						{document.status === 'failed' ? <Badge variant='destructive'>{t('app.documents.status.failed')}</Badge> : null}
						<DropdownMenu>
							<DropdownMenuTrigger render={<Button size='icon-xs' variant='ghost' />}>
								<MoreHorizontalIcon />
								<span className='sr-only'>{t('app.documents.menu')}</span>
							</DropdownMenuTrigger>
							<DropdownMenuContent align='end'>
								{document.status === 'failed' ? (
									<DropdownMenuItem onClick={() => onRetry(document)}>
										<RotateCcwIcon />
										{t('app.documents.retry')}
									</DropdownMenuItem>
								) : null}
								<DropdownMenuItem onClick={() => onDelete(document)} variant='destructive'>
									<TrashIcon />
									{t('app.documents.delete')}
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</CardAction>
				</CardHeader>
			</Card>
		</li>
	);
}

interface DocumentDrawerProps {
	/** The document to show; `null` closes the drawer. */
	readonly document: DocumentSummary | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly workspaceId: string;
}

/** A document read-only in a drawer: its pages, with nothing to select, ask or upload. */
function DocumentDrawer({ document, onOpenChange, workspaceId }: DocumentDrawerProps) {
	const [page, setPage] = useState<number | null>(null);
	return (
		<Drawer
			onOpenChange={open => {
				if (!open) setPage(null);
				onOpenChange(open);
			}}
			open={document !== null}
		>
			<DrawerContent className='h-[90dvh]'>
				<DrawerHeader className='border-b'>
					<DrawerTitle className='truncate'>{document?.name}</DrawerTitle>
				</DrawerHeader>
				{document ? (
					<div className='min-h-0 flex-1'>
						<DocumentViewer blocks={[]} document={document} documentId={document.id} onPageChange={setPage} page={page} readOnly workspaceId={workspaceId} />
					</div>
				) : null}
			</DrawerContent>
		</Drawer>
	);
}

interface DeleteDocumentDialogProps {
	/** The document to delete; `null` closes the dialog. */
	readonly document: DocumentSummary | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly workspaceId: string;
}

/** Confirms deleting a document; the gallery and the plan count refetch on success, and its tab closes. */
function DeleteDocumentDialog({ document, onOpenChange, workspaceId }: DeleteDocumentDialogProps) {
	const { t } = useTranslation();
	const deleteDocument = useDeleteDocument(workspaceId);
	const tabs = useDocumentTabs();

	const confirm = () => {
		if (!document) return;
		deleteDocument.mutate(document.id, {
			onError: () => toast.add({ title: t('app.documents.deleteFailed'), type: 'error' }),
			onSuccess: () => {
				tabs.close(document.id);
				onOpenChange(false);
			},
		});
	};

	return (
		<AlertDialog onOpenChange={onOpenChange} open={document !== null}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('app.documents.deleteDialog.title')}</AlertDialogTitle>
					<AlertDialogDescription>{t('app.documents.deleteDialog.description', { name: document?.name ?? '' })}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t('app.documents.deleteDialog.cancel')}</AlertDialogCancel>
					<AlertDialogAction disabled={deleteDocument.isPending} onClick={confirm} variant='destructive'>
						{deleteDocument.isPending ? <Spinner /> : null}
						{t('app.documents.deleteDialog.confirm')}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

/** Thumbnail-shaped cards with a name line. */
function CardsSkeleton() {
	return Array.from({ length: SKELETON_CARDS }, (_, index) => (
		// The skeleton cards have no identity but their position.
		// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders.
		<li className='flex flex-col gap-2' key={index}>
			<Skeleton className='aspect-3/4 w-full rounded-xl' />
			<Skeleton className='h-3 w-2/3' />
		</li>
	));
}
