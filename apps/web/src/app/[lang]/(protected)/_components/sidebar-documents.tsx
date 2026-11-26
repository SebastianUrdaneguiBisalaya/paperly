'use client';

import { DOCUMENT_CONTENT_TYPES, type DocumentSummary, documentsQuery, meQuery, useAddDocuments, useDeleteDocument } from '@paperly/client';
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
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@paperly/ui/components/context-menu';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import {
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSkeleton,
	useSidebar,
} from '@paperly/ui/components/sidebar';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { Tooltip, TooltipContent, TooltipTrigger } from '@paperly/ui/components/tooltip';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { FileTextIcon, MoreHorizontalIcon, PlusIcon, TrashIcon } from 'lucide-react';
import { useParams } from 'next/navigation';
import { parseAsString, useQueryState } from 'nuqs';
import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useLoadMore } from '../_lib/use-load-more';

/** `react-dropzone`'s `accept`: the document content types with their extension. */
const ACCEPT = Object.fromEntries(DOCUMENT_CONTENT_TYPES.map(type => [type, ['.pdf']]));

/**
 * The documents group of the sidebar inside a workspace: each document with
 * its status, the count against the plan, a `+` to upload, and a menu to open
 * or delete each one. Loads more documents as the list scrolls.
 */
export function SidebarDocuments() {
	const params = useParams();
	const workspaceId = typeof params.workspaceId === 'string' ? params.workspaceId : null;
	if (!workspaceId) return null;
	return <WorkspaceDocuments workspaceId={workspaceId} />;
}

function WorkspaceDocuments({ workspaceId }: { readonly workspaceId: string }) {
	const { t } = useTranslation();
	const documents = useInfiniteQuery(documentsQuery(workspaceId));
	const { data: me } = useQuery(meQuery());
	const { add } = useAddDocuments(workspaceId);
	const { getInputProps, open } = useDropzone({ accept: ACCEPT, noDrag: true, onDrop: (accepted, rejected) => add([...accepted, ...rejected.map(rejection => rejection.file)]) });
	const loadMoreRef = useLoadMore(() => void documents.fetchNextPage(), documents.hasNextPage && !documents.isFetchingNextPage);
	const [deleting, setDeleting] = useState<DocumentSummary | null>(null);

	const total = documents.data?.pages[0]?.total;
	const items = documents.data?.pages.flatMap(page => page.items) ?? [];
	const max = me?.plan.maxDocuments;

	return (
		<SidebarGroup>
			<SidebarGroupLabel>
				<span className='flex-1'>{t('app.sidebar.documents')}</span>
				{total !== undefined && max !== undefined ? (
					<Tooltip>
						<TooltipTrigger render={<span className='me-6 tabular-nums' />}>{t('app.documents.count', { count: total, max })}</TooltipTrigger>
						<TooltipContent>{t('app.documents.countLabel', { count: total, max })}</TooltipContent>
					</Tooltip>
				) : null}
			</SidebarGroupLabel>
			<input {...getInputProps()} />
			<SidebarGroupAction onClick={open} title={t('app.documents.add')}>
				<PlusIcon />
				<span className='sr-only'>{t('app.documents.add')}</span>
			</SidebarGroupAction>
			<SidebarGroupContent>
				<SidebarMenu>
					{documents.isPending ? (
						<DocumentsSkeleton />
					) : documents.isError ? (
						<li className='px-2 py-1 text-destructive text-xs'>{t('app.documents.loadFailed')}</li>
					) : (
						items.map(document => <DocumentItem document={document} key={document.id} onDelete={setDeleting} />)
					)}
					{documents.isFetchingNextPage ? <DocumentsSkeleton /> : null}
					<li aria-hidden ref={loadMoreRef} />
				</SidebarMenu>
			</SidebarGroupContent>
			<DeleteDocumentDialog document={deleting} onOpenChange={next => (next ? null : setDeleting(null))} workspaceId={workspaceId} />
		</SidebarGroup>
	);
}

interface DocumentItemProps {
	readonly document: DocumentSummary;
	readonly onDelete: (document: DocumentSummary) => void;
}

/** A document with its status; right click or `⋯` opens its menu. */
function DocumentItem({ document, onDelete }: DocumentItemProps) {
	const { t } = useTranslation();
	const { isMobile } = useSidebar();
	const [openDocument, setOpenDocument] = useQueryState('doc', parseAsString);
	const open = () => void setOpenDocument(document.id);
	const busy = document.status === 'uploading' || document.status === 'processing';

	return (
		<ContextMenu>
			<ContextMenuTrigger render={<SidebarMenuItem />}>
				<SidebarMenuButton isActive={openDocument === document.id} onClick={open} tooltip={document.name}>
					<FileTextIcon />
					<span className='flex-1 truncate'>{document.name}</span>
					{busy ? <Spinner aria-label={t(`app.documents.status.${document.status}`)} className='me-5' /> : null}
					{document.status === 'failed' ? (
						<Badge className='me-5' variant='destructive'>
							{t('app.documents.status.failed')}
						</Badge>
					) : null}
				</SidebarMenuButton>
				<DropdownMenu>
					<DropdownMenuTrigger render={<SidebarMenuAction showOnHover />}>
						<MoreHorizontalIcon />
						<span className='sr-only'>{t('app.documents.menu')}</span>
					</DropdownMenuTrigger>
					<DropdownMenuContent align={isMobile ? 'end' : 'start'} side={isMobile ? 'bottom' : 'right'}>
						<DropdownMenuItem onClick={open}>
							<FileTextIcon />
							{t('app.documents.open')}
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => onDelete(document)} variant='destructive'>
							<TrashIcon />
							{t('app.documents.delete')}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</ContextMenuTrigger>
			<ContextMenuContent>
				<ContextMenuItem onClick={open}>
					<FileTextIcon />
					{t('app.documents.open')}
				</ContextMenuItem>
				<ContextMenuItem onClick={() => onDelete(document)} variant='destructive'>
					<TrashIcon />
					{t('app.documents.delete')}
				</ContextMenuItem>
			</ContextMenuContent>
		</ContextMenu>
	);
}

interface DeleteDocumentDialogProps {
	/** The document to delete; `null` closes the dialog. */
	readonly document: DocumentSummary | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly workspaceId: string;
}

/** Confirms deleting a document; the list and the plan count refetch on success. */
function DeleteDocumentDialog({ document, onOpenChange, workspaceId }: DeleteDocumentDialogProps) {
	const { t } = useTranslation();
	const deleteDocument = useDeleteDocument(workspaceId);
	const [openDocument, setOpenDocument] = useQueryState('doc', parseAsString);

	const confirm = () => {
		if (!document) return;
		deleteDocument.mutate(document.id, {
			onError: () => toast.add({ title: t('app.documents.deleteFailed'), type: 'error' }),
			onSuccess: () => {
				if (openDocument === document.id) void setOpenDocument(null);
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

/** Three rows with an icon, the shape of the documents. */
function DocumentsSkeleton() {
	return (
		<>
			<SidebarMenuItem>
				<SidebarMenuSkeleton showIcon />
			</SidebarMenuItem>
			<SidebarMenuItem>
				<SidebarMenuSkeleton showIcon />
			</SidebarMenuItem>
			<SidebarMenuItem>
				<SidebarMenuSkeleton showIcon />
			</SidebarMenuItem>
		</>
	);
}
