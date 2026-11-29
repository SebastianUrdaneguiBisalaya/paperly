'use client';

import { type DocumentSummary, documentsQuery, useDeleteDocument, useRetryDocument } from '@paperly/client';
import { useLocale, useTranslation } from '@paperly/i18n/react';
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
import { Drawer, DrawerClose, DrawerContent, DrawerHeader, DrawerTitle } from '@paperly/ui/components/drawer';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@paperly/ui/components/empty';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@paperly/ui/components/table';
import { toast } from '@paperly/ui/components/toast';
import { useInfiniteQuery } from '@tanstack/react-query';
import { createColumnHelper, type PaginationState, rowPaginationFeature, tableFeatures, useTable } from '@tanstack/react-table';
import { FilesIcon, MoreHorizontalIcon, RotateCcwIcon, TrashIcon, XIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TablePagination } from '../../../_components/table-pagination';
import { useDocumentTabs } from '../../../_lib/use-document-tabs';
import { useIsBrowser } from '../../../_lib/use-is-browser';
import { DocumentViewer } from './document-viewer';

/** Documents per page; the server's default page size. */
const PAGE_SIZE = 20;
/** Rows of the skeleton. */
const SKELETON_ROWS = 6;

const features = tableFeatures({ rowPaginationFeature });
const helper = createColumnHelper<typeof features, DocumentSummary>();

interface DocumentsTableProps {
	readonly workspaceId: string;
}

/**
 * Every document of the workspace in a table, one server page at a time with
 * previous and next buttons. The pages come by cursor, so a page is fetched
 * the first time it is shown and kept after. A row opens the document
 * read-only in a drawer; its menu deletes it, or retries it when its
 * processing failed. Picking documents to chat about and uploading happen on
 * the workspace home.
 */
export function DocumentsTable({ workspaceId }: DocumentsTableProps) {
	const { t } = useTranslation();
	const locale = useLocale();
	const documents = useInfiniteQuery(documentsQuery(workspaceId));
	// The list is not prefetched on the server, so it shows its skeleton until hydrated (see `useIsBrowser`).
	const isBrowser = useIsBrowser();
	const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: PAGE_SIZE });
	const [viewing, setViewing] = useState<DocumentSummary | null>(null);
	const [deleting, setDeleting] = useState<DocumentSummary | null>(null);
	const retryDocument = useRetryDocument(workspaceId);

	const pages = documents.data?.pages;
	// A deleted document can leave fewer pages than the current index; the last one is shown then.
	const pageIndex = pages ? Math.min(pagination.pageIndex, Math.max(0, pages.length - 1)) : 0;
	const data = pages?.[pageIndex]?.items ?? [];
	const total = pages?.[0]?.total ?? 0;

	const columns = useMemo(() => {
		const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
		const retry = (document: DocumentSummary) =>
			retryDocument.mutate(document, {
				onError: error => toast.add({ title: t(error.code === 'quota_exceeded' ? 'app.documents.retryQuotaExceeded' : 'app.documents.retryFailed'), type: 'error' }),
			});
		return helper.columns([
			helper.accessor('name', {
				cell: info => (
					<button
						className='max-w-md truncate text-start font-medium outline-none hover:underline focus-visible:underline'
						onClick={() => setViewing(info.row.original)}
						title={info.getValue()}
						type='button'
					>
						{info.getValue()}
					</button>
				),
				header: () => t('app.documents.table.columns.name'),
			}),
			helper.accessor('status', { cell: info => <StatusBadge status={info.getValue()} />, header: () => t('app.documents.table.columns.status') }),
			helper.accessor('unitCount', { cell: info => info.getValue() ?? '—', header: () => t('app.documents.table.columns.pages') }),
			helper.accessor('sizeBytes', { cell: info => formatBytes(info.getValue(), locale), header: () => t('app.documents.table.columns.size') }),
			helper.accessor('contentType', { cell: info => typeLabel(info.getValue()), header: () => t('app.documents.table.columns.type') }),
			helper.accessor('createdAt', { cell: info => date.format(info.getValue()), header: () => t('app.documents.table.columns.added') }),
			helper.display({
				cell: info => <DocumentMenu document={info.row.original} onDelete={setDeleting} onRetry={retry} />,
				header: () => <span className='sr-only'>{t('app.documents.menu')}</span>,
				id: 'actions',
			}),
		]);
	}, [locale, retryDocument, t]);

	const table = useTable({
		columns,
		data,
		features,
		manualPagination: true,
		onPaginationChange: setPagination,
		rowCount: total,
		state: { pagination: { ...pagination, pageIndex } },
	});

	const goTo = async (next: number) => {
		// The page after the last loaded one is fetched by its cursor first.
		if (pages && next >= pages.length) {
			const fetched = await documents.fetchNextPage();
			if (fetched.isError) return;
		}
		table.setPageIndex(next);
	};

	return (
		<div className='flex w-full flex-col gap-4 p-4'>
			<h1 className='font-heading font-medium text-xl'>{t('app.documents.gallery.title')}</h1>
			{!isBrowser || documents.isPending ? (
				<TableSkeleton />
			) : documents.isError ? (
				<p className='text-destructive text-sm'>{t('app.documents.loadFailed')}</p>
			) : total === 0 ? (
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
				<>
					<Table>
						<TableHeader>
							{table.getHeaderGroups().map(group => (
								<TableRow key={group.id}>
									{group.headers.map(header => (
										<TableHead key={header.id}>{header.isPlaceholder ? null : <table.FlexRender header={header} />}</TableHead>
									))}
								</TableRow>
							))}
						</TableHeader>
						<TableBody>
							{table.getRowModel().rows.map(row => (
								<TableRow className='cursor-pointer' key={row.id} onClick={() => setViewing(row.original)}>
									{row.getAllCells().map(cell => (
										// The menu cell keeps its clicks, so opening the menu does not open the document.
										<TableCell key={cell.id} onClick={cell.column.id === 'actions' ? event => event.stopPropagation() : undefined}>
											<table.FlexRender cell={cell} />
										</TableCell>
									))}
								</TableRow>
							))}
						</TableBody>
					</Table>
					<TablePagination
						disabled={documents.isFetchingNextPage}
						onNext={() => void goTo(pageIndex + 1)}
						onPrevious={() => void goTo(pageIndex - 1)}
						page={pageIndex + 1}
						pageCount={table.getPageCount()}
					/>
				</>
			)}
			<DocumentDrawer document={viewing} onOpenChange={next => (next ? null : setViewing(null))} workspaceId={workspaceId} />
			<DeleteDocumentDialog document={deleting} onOpenChange={next => (next ? null : setDeleting(null))} workspaceId={workspaceId} />
		</div>
	);
}

/** The status of a document: a spinner while it is uploaded or processed. */
function StatusBadge({ status }: { readonly status: DocumentSummary['status'] }) {
	const { t } = useTranslation();
	const label = t(`app.documents.status.${status}`);
	if (status === 'failed') return <Badge variant='destructive'>{label}</Badge>;
	if (status === 'ready') return <Badge variant='secondary'>{label}</Badge>;
	return (
		<Badge variant='outline'>
			<Spinner />
			{label}
		</Badge>
	);
}

interface DocumentMenuProps {
	readonly document: DocumentSummary;
	readonly onDelete: (document: DocumentSummary) => void;
	readonly onRetry: (document: DocumentSummary) => void;
}

/** `⋯`: retry a failed document, or delete it. */
function DocumentMenu({ document, onDelete, onRetry }: DocumentMenuProps) {
	const { t } = useTranslation();
	return (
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
	);
}

const BYTE_UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;

/** A size in the largest unit that keeps it at least 1, e.g. `2.4 MB`. */
function formatBytes(bytes: number, locale: string): string {
	let value = bytes;
	let unit = 0;
	while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
		value /= 1024;
		unit += 1;
	}
	return new Intl.NumberFormat(locale, { maximumFractionDigits: unit === 0 ? 0 : 1, style: 'unit', unit: BYTE_UNITS[unit], unitDisplay: 'short' }).format(value);
}

/** The short name of a content type, e.g. `PDF` for `application/pdf`. */
function typeLabel(contentType: string): string {
	const subtype = contentType.split('/').pop() ?? contentType;
	return subtype.toUpperCase();
}

interface DocumentDrawerProps {
	/** The document to show; `null` closes the drawer. */
	readonly document: DocumentSummary | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly workspaceId: string;
}

/** A document read-only in a drawer the height of the screen: its pages, with nothing to select, ask or upload. */
function DocumentDrawer({ document, onOpenChange, workspaceId }: DocumentDrawerProps) {
	const { t } = useTranslation();
	const [page, setPage] = useState<number | null>(null);
	return (
		<Drawer
			onOpenChange={open => {
				if (!open) setPage(null);
				onOpenChange(open);
			}}
			open={document !== null}
		>
			{/* The whole height of the screen, overriding the drawer's default top gap. */}
			<DrawerContent className='h-dvh data-[swipe-axis=y]:[--drawer-content-max-height:100dvh]'>
				<DrawerHeader className='flex-row items-center gap-2 border-b'>
					<DrawerTitle className='min-w-0 flex-1 truncate'>{document?.name}</DrawerTitle>
					<DrawerClose render={<Button size='icon-sm' variant='ghost' />}>
						<XIcon />
						<span className='sr-only'>{t('app.documents.table.close')}</span>
					</DrawerClose>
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

/** Confirms deleting a document; the table and the plan count refetch on success, and its tab closes. */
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

/** Rows of text, the shape of the table. */
function TableSkeleton() {
	return (
		<div className='flex flex-col gap-2'>
			<Skeleton className='h-9 w-full' />
			{Array.from({ length: SKELETON_ROWS }, (_, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders.
				<Skeleton className='h-10 w-full' key={index} />
			))}
		</div>
	);
}
