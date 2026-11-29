'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type ReportSummary, reportsQuery, useCreateReport, useDeleteReport, useRenameReport } from '@paperly/client';
import type { Translator } from '@paperly/i18n';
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
import { Checkbox } from '@paperly/ui/components/checkbox';
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@paperly/ui/components/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@paperly/ui/components/field';
import { Input } from '@paperly/ui/components/input';
import {
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuAction,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSkeleton,
	useSidebar,
} from '@paperly/ui/components/sidebar';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useInfiniteQuery } from '@tanstack/react-query';
import { FileTextIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, TrashIcon } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { tabsBlock, useDocumentLookup } from '../_lib/use-document-lookup';
import { useDocumentTabs } from '../_lib/use-document-tabs';
import { useIsBrowser } from '../_lib/use-is-browser';
import { useLoadMore } from '../_lib/use-load-more';
import { useOpenReport } from '../_lib/use-open-report';
import { collapsedItemClassName, SidebarCollapsedList } from './sidebar-collapsed-list';

/** Matches `MAX_REPORT_TITLE_LENGTH` of `@paperly/reports`, which is not client-safe. */
const TITLE_MAX = 300;

/**
 * The reports group of the sidebar inside a workspace: reports newest first
 * with their status, loading more on scroll, a "New report" action, and a
 * menu to rename or delete each one. A report opens in the report panel.
 */
export function SidebarReports() {
	const params = useParams();
	const workspaceId = typeof params.workspaceId === 'string' ? params.workspaceId : null;
	if (!workspaceId) return null;
	return <WorkspaceReports conversationId={typeof params.conversationId === 'string' ? params.conversationId : null} workspaceId={workspaceId} />;
}

interface WorkspaceReportsProps {
	/** The open conversation, which a new report can be written from. */
	readonly conversationId: string | null;
	readonly workspaceId: string;
}

function WorkspaceReports({ conversationId, workspaceId }: WorkspaceReportsProps) {
	const { t } = useTranslation();
	const { activeId, open: setActiveId } = useOpenReport(workspaceId);
	const reports = useInfiniteQuery(reportsQuery(workspaceId));
	// The list is not prefetched on the server, so it shows its skeleton until hydrated (see `useIsBrowser`).
	const isBrowser = useIsBrowser();
	const loadMoreRef = useLoadMore(() => void reports.fetchNextPage(), reports.hasNextPage && !reports.isFetchingNextPage);
	const [creating, setCreating] = useState(false);
	const [renaming, setRenaming] = useState<ReportSummary | null>(null);
	const [deleting, setDeleting] = useState<ReportSummary | null>(null);
	const items = reports.data?.pages.flatMap(page => page.items) ?? [];
	const { isMobile, state } = useSidebar();

	// Collapsed to icons: one icon whose list opens on hover. The mobile sidebar is a sheet, never collapsed.
	if (state === 'collapsed' && !isMobile) {
		return (
			<>
				<SidebarCollapsedList
					action={
						<Button onClick={() => setCreating(true)} size='icon-xs' title={t('app.reports.newReport')} variant='ghost'>
							<PlusIcon />
							<span className='sr-only'>{t('app.reports.newReport')}</span>
						</Button>
					}
					active={activeId !== null}
					icon={<FileTextIcon />}
					label={t('app.sidebar.reports')}
				>
					{!isBrowser || reports.isPending ? (
						<ReportsSkeleton />
					) : reports.isError ? (
						<li className='px-2 py-1 text-destructive text-xs'>{t('app.reports.loadFailed')}</li>
					) : items.length === 0 ? (
						<li className='px-2 py-1 text-muted-foreground text-xs'>{t('app.sidebar.noReports')}</li>
					) : (
						items.map(report => (
							<li key={report.id}>
								<button className={collapsedItemClassName(report.id === activeId)} onClick={() => setActiveId(report.id)} type='button'>
									{report.status === 'generating' ? <Spinner aria-label={t('app.reports.status.generating')} /> : null}
									<span className='truncate'>{report.title}</span>
									{report.status === 'failed' ? (
										<Badge className='ms-auto' variant='destructive'>
											{t('app.reports.status.failed')}
										</Badge>
									) : null}
								</button>
							</li>
						))
					)}
					{reports.isFetchingNextPage ? <ReportsSkeleton /> : null}
					<li aria-hidden ref={loadMoreRef} />
				</SidebarCollapsedList>
				<NewReportDialog conversationId={conversationId} onOpenChange={setCreating} open={creating} workspaceId={workspaceId} />
			</>
		);
	}

	return (
		// Chats and reports split the free height of the sidebar in half; each scrolls inside.
		<SidebarGroup className='min-h-0 flex-1 basis-0' data-tour='reports'>
			<SidebarGroupLabel>{t('app.sidebar.reports')}</SidebarGroupLabel>
			<SidebarGroupAction onClick={() => setCreating(true)} title={t('app.reports.newReport')}>
				<PlusIcon />
				<span className='sr-only'>{t('app.reports.newReport')}</span>
			</SidebarGroupAction>
			<SidebarGroupContent className='min-h-0 flex-1 overflow-y-auto'>
				<SidebarMenu>
					{!isBrowser || reports.isPending ? (
						<ReportsSkeleton />
					) : reports.isError ? (
						<li className='px-2 py-1 text-destructive text-xs'>{t('app.reports.loadFailed')}</li>
					) : (
						items.map(report => <ReportItem active={report.id === activeId} key={report.id} onDelete={setDeleting} onOpen={setActiveId} onRename={setRenaming} report={report} />)
					)}
					{reports.isFetchingNextPage ? <ReportsSkeleton /> : null}
					<li aria-hidden ref={loadMoreRef} />
				</SidebarMenu>
			</SidebarGroupContent>
			<NewReportDialog conversationId={conversationId} onOpenChange={setCreating} open={creating} workspaceId={workspaceId} />
			<RenameReportDialog onOpenChange={next => (next ? null : setRenaming(null))} report={renaming} workspaceId={workspaceId} />
			<DeleteReportDialog onDeleted={id => (id === activeId ? setActiveId(null) : null)} onOpenChange={next => (next ? null : setDeleting(null))} report={deleting} workspaceId={workspaceId} />
		</SidebarGroup>
	);
}

interface ReportItemProps {
	readonly active: boolean;
	readonly onDelete: (report: ReportSummary) => void;
	readonly onOpen: (reportId: string) => void;
	readonly onRename: (report: ReportSummary) => void;
	readonly report: ReportSummary;
}

/** A report with its status; `⋯` opens its menu. */
function ReportItem({ active, onDelete, onOpen, onRename, report }: ReportItemProps) {
	const { t } = useTranslation();
	const { isMobile } = useSidebar();
	return (
		<SidebarMenuItem>
			<SidebarMenuButton isActive={active} onClick={() => onOpen(report.id)} tooltip={report.title}>
				{report.status === 'generating' ? <Spinner aria-label={t('app.reports.status.generating')} /> : <FileTextIcon />}
				<span className='truncate'>{report.title}</span>
			</SidebarMenuButton>
			{report.status === 'failed' ? (
				<SidebarMenuBadge>
					<Badge variant='destructive'>{t('app.reports.status.failed')}</Badge>
				</SidebarMenuBadge>
			) : null}
			<DropdownMenu>
				<DropdownMenuTrigger render={<SidebarMenuAction showOnHover />}>
					<MoreHorizontalIcon />
					<span className='sr-only'>{t('app.reports.menu')}</span>
				</DropdownMenuTrigger>
				<DropdownMenuContent align={isMobile ? 'end' : 'start'} side={isMobile ? 'bottom' : 'right'}>
					<DropdownMenuItem onClick={() => onRename(report)}>
						<PencilIcon />
						{t('app.reports.rename')}
					</DropdownMenuItem>
					<DropdownMenuItem onClick={() => onDelete(report)} variant='destructive'>
						<TrashIcon />
						{t('app.reports.delete')}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
		</SidebarMenuItem>
	);
}

function titleSchema(t: Translator, prefix: 'newDialog.topic' | 'renameDialog.name') {
	return z
		.string()
		.trim()
		.min(1, { error: t(`app.reports.${prefix}Required`) })
		.max(TITLE_MAX, { error: t(`app.reports.${prefix}TooLong`, { count: TITLE_MAX }) });
}

export interface NewReportDialogProps {
	readonly conversationId: string | null;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
	readonly workspaceId: string;
}

/** Creates a report about a title from the open tabs, optionally from the open conversation too; a toast tells when it is written. */
export function NewReportDialog({ conversationId, onOpenChange, open, workspaceId }: NewReportDialogProps) {
	const { t } = useTranslation();
	const create = useCreateReport(workspaceId);
	const { tabs } = useDocumentTabs();
	const block = tabsBlock(tabs, useDocumentLookup(workspaceId));
	const {
		control,
		formState: { errors },
		handleSubmit,
		register,
		reset,
		setError,
	} = useForm({ defaultValues: { fromConversation: false, title: '' }, resolver: zodResolver(z.object({ fromConversation: z.boolean(), title: titleSchema(t, 'newDialog.topic') })) });

	useEffect(() => {
		if (open) reset({ fromConversation: false, title: '' });
	}, [open, reset]);

	const onSubmit = handleSubmit(({ fromConversation, title }) => {
		create.mutate(
			{ documentIds: tabs, title, ...(fromConversation && conversationId ? { conversationId } : {}) },
			{
				onError: error => setError('root', { message: error.code === 'quota_exceeded' ? t('app.reports.newDialog.quotaExceeded') : t('app.reports.newDialog.failed') }),
				onSuccess: () => onOpenChange(false),
			}
		);
	});

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent>
				<form noValidate onSubmit={onSubmit}>
					<DialogHeader>
						<DialogTitle>{t('app.reports.newDialog.title')}</DialogTitle>
					</DialogHeader>
					<FieldGroup className='py-4'>
						<Field data-invalid={errors.title ? true : undefined}>
							<FieldLabel htmlFor='report-title'>{t('app.reports.newDialog.topic')}</FieldLabel>
							<Input
								aria-invalid={errors.title ? true : undefined}
								autoComplete='off'
								autoFocus
								id='report-title'
								placeholder={t('app.reports.newDialog.topicPlaceholder')}
								{...register('title')}
							/>
							<FieldError>{errors.title?.message}</FieldError>
						</Field>
						{conversationId ? (
							<Field orientation='horizontal'>
								<Controller
									control={control}
									name='fromConversation'
									render={({ field }) => <Checkbox checked={field.value} id='report-from-conversation' onCheckedChange={checked => field.onChange(checked === true)} />}
								/>
								<FieldLabel htmlFor='report-from-conversation'>{t('app.reports.newDialog.fromConversation')}</FieldLabel>
							</Field>
						) : null}
						{block ? <FieldDescription>{block === 'no_documents' ? t('app.reports.newDialog.noDocuments') : t('app.reports.newDialog.processing')}</FieldDescription> : null}
						<FieldError>{errors.root?.message}</FieldError>
					</FieldGroup>
					<DialogFooter>
						<DialogClose render={<Button type='button' variant='outline' />}>{t('app.reports.newDialog.cancel')}</DialogClose>
						<Button disabled={create.isPending || block !== null} type='submit'>
							{create.isPending ? <Spinner /> : null}
							{t('app.reports.newDialog.submit')}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

interface ReportDialogProps {
	readonly onOpenChange: (open: boolean) => void;
	/** The report; `null` closes the dialog. */
	readonly report: ReportSummary | null;
	readonly workspaceId: string;
}

/** Renames a report; the sidebar and the panel refetch on success. */
function RenameReportDialog({ onOpenChange, report, workspaceId }: ReportDialogProps) {
	const { t } = useTranslation();
	const rename = useRenameReport(workspaceId);
	const {
		formState: { errors },
		handleSubmit,
		register,
		reset,
		setError,
	} = useForm({ defaultValues: { title: '' }, resolver: zodResolver(z.object({ title: titleSchema(t, 'renameDialog.name') })) });

	useEffect(() => {
		if (report) reset({ title: report.title });
	}, [report, reset]);

	const onSubmit = handleSubmit(({ title }) => {
		if (!report) return;
		rename.mutate({ reportId: report.id, title }, { onError: () => setError('root', { message: t('app.reports.renameDialog.failed') }), onSuccess: () => onOpenChange(false) });
	});

	return (
		<Dialog onOpenChange={onOpenChange} open={report !== null}>
			<DialogContent>
				<form noValidate onSubmit={onSubmit}>
					<DialogHeader>
						<DialogTitle>{t('app.reports.renameDialog.title')}</DialogTitle>
					</DialogHeader>
					<FieldGroup className='py-4'>
						<Field data-invalid={errors.title ? true : undefined}>
							<FieldLabel htmlFor='report-name'>{t('app.reports.renameDialog.name')}</FieldLabel>
							<Input aria-invalid={errors.title ? true : undefined} autoComplete='off' autoFocus id='report-name' {...register('title')} />
							<FieldError>{errors.title?.message}</FieldError>
						</Field>
						<FieldError>{errors.root?.message}</FieldError>
					</FieldGroup>
					<DialogFooter>
						<DialogClose render={<Button type='button' variant='outline' />}>{t('app.reports.renameDialog.cancel')}</DialogClose>
						<Button disabled={rename.isPending} type='submit'>
							{rename.isPending ? <Spinner /> : null}
							{t('app.reports.renameDialog.submit')}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

/** Confirms deleting a report; the panel closes when it showed it. */
function DeleteReportDialog({ onDeleted, onOpenChange, report, workspaceId }: ReportDialogProps & { readonly onDeleted: (reportId: string) => void }) {
	const { t } = useTranslation();
	const remove = useDeleteReport(workspaceId);

	const confirm = () => {
		if (!report) return;
		remove.mutate(report.id, {
			onError: () => toast.add({ title: t('app.reports.deleteFailed'), type: 'error' }),
			onSuccess: () => {
				onDeleted(report.id);
				onOpenChange(false);
			},
		});
	};

	return (
		<AlertDialog onOpenChange={onOpenChange} open={report !== null}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('app.reports.deleteDialog.title')}</AlertDialogTitle>
					<AlertDialogDescription>{t('app.reports.deleteDialog.description', { name: report?.title ?? '' })}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel>{t('app.reports.deleteDialog.cancel')}</AlertDialogCancel>
					<AlertDialogAction disabled={remove.isPending} onClick={confirm} variant='destructive'>
						{remove.isPending ? <Spinner /> : null}
						{t('app.reports.deleteDialog.confirm')}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

/** Three text rows, the shape of the reports. */
function ReportsSkeleton() {
	return (
		<>
			<SidebarMenuItem>
				<SidebarMenuSkeleton />
			</SidebarMenuItem>
			<SidebarMenuItem>
				<SidebarMenuSkeleton />
			</SidebarMenuItem>
			<SidebarMenuItem>
				<SidebarMenuSkeleton />
			</SidebarMenuItem>
		</>
	);
}
