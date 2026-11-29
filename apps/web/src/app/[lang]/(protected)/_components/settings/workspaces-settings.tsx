'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useDeleteWorkspace, useRenameWorkspace, type WorkspaceSummary, workspacesQuery } from '@paperly/client';
import type { Translator } from '@paperly/i18n';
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
import { Button } from '@paperly/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@paperly/ui/components/card';
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@paperly/ui/components/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@paperly/ui/components/dropdown-menu';
import { Field, FieldError, FieldGroup, FieldLabel } from '@paperly/ui/components/field';
import { Input } from '@paperly/ui/components/input';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@paperly/ui/components/table';
import { toast } from '@paperly/ui/components/toast';
import { useQuery } from '@tanstack/react-query';
import { createColumnHelper, createPaginatedRowModel, rowPaginationFeature, tableFeatures, useTable } from '@tanstack/react-table';
import { MoreHorizontalIcon, PencilIcon, TrashIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { TablePagination } from '../table-pagination';

/** Matches `workspaceBodySchema` of `@paperly/workspaces`, which is not client-safe. */
const NAME_MAX = 100;

/** Workspaces per page. */
const PAGE_SIZE = 10;

const features = tableFeatures({ paginatedRowModel: createPaginatedRowModel(), rowPaginationFeature });
const helper = createColumnHelper<typeof features, WorkspaceSummary>();
const NO_WORKSPACES: readonly WorkspaceSummary[] = [];

/** Who may rename a workspace (`workspace:update`) and delete it (`workspace:delete`); the server checks it again. */
const canRename = (workspace: WorkspaceSummary) => workspace.role === 'owner' || workspace.role === 'admin';
const canDelete = (workspace: WorkspaceSummary) => workspace.role === 'owner';

/** The workspaces section: a paginated table with a menu to rename or delete each workspace. */
export function WorkspacesSettings() {
	const { t } = useTranslation();
	const locale = useLocale();
	const workspaces = useQuery(workspacesQuery());
	const [renaming, setRenaming] = useState<WorkspaceSummary | null>(null);
	const [deleting, setDeleting] = useState<WorkspaceSummary | null>(null);

	const columns = useMemo(() => {
		const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
		return helper.columns([
			helper.accessor('name', { cell: info => <span className='font-medium'>{info.getValue()}</span>, header: () => t('app.settings.workspaces.columns.name') }),
			helper.accessor('role', { cell: info => t(`app.settings.workspaces.roles.${info.getValue()}`), header: () => t('app.settings.workspaces.columns.role') }),
			helper.accessor('createdAt', { cell: info => date.format(info.getValue()), header: () => t('app.settings.workspaces.columns.createdAt') }),
			helper.display({
				cell: info => <WorkspaceActions onDelete={setDeleting} onRename={setRenaming} workspace={info.row.original} />,
				header: () => <span className='sr-only'>{t('app.settings.workspaces.actions')}</span>,
				id: 'actions',
			}),
		]);
	}, [locale, t]);

	const table = useTable({ columns, data: workspaces.data ?? NO_WORKSPACES, features, initialState: { pagination: { pageIndex: 0, pageSize: PAGE_SIZE } } });
	const { pageIndex } = table.state.pagination;

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.workspaces.title')}</CardTitle>
				<CardDescription>{t('app.settings.workspaces.description')}</CardDescription>
			</CardHeader>
			<CardContent className='flex flex-col gap-3'>
				{workspaces.isPending ? (
					<Skeleton className='h-48 w-full' />
				) : workspaces.isError ? (
					<p className='text-destructive text-sm'>{t('app.settings.workspaces.loadFailed')}</p>
				) : workspaces.data.length === 0 ? (
					<p className='py-4 text-center text-muted-foreground text-sm'>{t('app.settings.workspaces.empty')}</p>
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
									<TableRow key={row.id}>
										{row.getAllCells().map(cell => (
											<TableCell className={cell.column.id === 'actions' ? 'w-10 text-end' : undefined} key={cell.id}>
												<table.FlexRender cell={cell} />
											</TableCell>
										))}
									</TableRow>
								))}
							</TableBody>
						</Table>
						<TablePagination onNext={() => table.nextPage()} onPrevious={() => table.previousPage()} page={pageIndex + 1} pageCount={table.getPageCount()} />
					</>
				)}
			</CardContent>
			<RenameWorkspaceDialog onOpenChange={next => (next ? null : setRenaming(null))} workspace={renaming} />
			<DeleteWorkspaceDialog onOpenChange={next => (next ? null : setDeleting(null))} workspace={deleting} />
		</Card>
	);
}

interface WorkspaceActionsProps {
	readonly onDelete: (workspace: WorkspaceSummary) => void;
	readonly onRename: (workspace: WorkspaceSummary) => void;
	readonly workspace: WorkspaceSummary;
}

/** The `⋯` menu of a workspace, with the actions the user's role allows. */
function WorkspaceActions({ onDelete, onRename, workspace }: WorkspaceActionsProps) {
	const { t } = useTranslation();
	if (!(canRename(workspace) || canDelete(workspace))) return null;
	return (
		<DropdownMenu>
			<DropdownMenuTrigger render={<Button size='icon-sm' variant='ghost' />}>
				<MoreHorizontalIcon />
				<span className='sr-only'>{t('app.settings.workspaces.actions')}</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent align='end'>
				{canRename(workspace) ? (
					<DropdownMenuItem onClick={() => onRename(workspace)}>
						<PencilIcon />
						{t('app.settings.workspaces.rename')}
					</DropdownMenuItem>
				) : null}
				{canDelete(workspace) ? (
					<DropdownMenuItem onClick={() => onDelete(workspace)} variant='destructive'>
						<TrashIcon />
						{t('app.settings.workspaces.delete')}
					</DropdownMenuItem>
				) : null}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

function nameSchema(t: Translator) {
	return z.object({
		name: z
			.string()
			.trim()
			.min(1, { error: t('app.workspaces.createDialog.nameRequired') })
			.max(NAME_MAX, { error: t('app.workspaces.createDialog.nameTooLong', { count: NAME_MAX }) }),
	});
}

interface WorkspaceDialogProps {
	readonly onOpenChange: (open: boolean) => void;
	/** The workspace; `null` closes the dialog. */
	readonly workspace: WorkspaceSummary | null;
}

/** Renames a workspace; the workspaces refetch on success. */
function RenameWorkspaceDialog({ onOpenChange, workspace }: WorkspaceDialogProps) {
	const { t } = useTranslation();
	const rename = useRenameWorkspace();
	const {
		formState: { errors },
		handleSubmit,
		register,
		reset,
		setError,
	} = useForm({ defaultValues: { name: '' }, resolver: zodResolver(nameSchema(t)) });

	useEffect(() => {
		if (workspace) reset({ name: workspace.name });
	}, [reset, workspace]);

	const onSubmit = handleSubmit(({ name }) => {
		if (!workspace) return;
		rename.mutate({ name, workspaceId: workspace.id }, { onError: () => setError('root', { message: t('app.settings.workspaces.renameDialog.failed') }), onSuccess: () => onOpenChange(false) });
	});

	return (
		<Dialog onOpenChange={onOpenChange} open={workspace !== null}>
			<DialogContent>
				<form noValidate onSubmit={onSubmit}>
					<DialogHeader>
						<DialogTitle>{t('app.settings.workspaces.renameDialog.title')}</DialogTitle>
					</DialogHeader>
					<FieldGroup className='py-4'>
						<Field data-invalid={errors.name ? true : undefined}>
							<FieldLabel htmlFor='workspace-name'>{t('app.settings.workspaces.renameDialog.name')}</FieldLabel>
							<Input aria-invalid={errors.name ? true : undefined} autoComplete='off' autoFocus id='workspace-name' {...register('name')} />
							<FieldError>{errors.name?.message}</FieldError>
						</Field>
						<FieldError>{errors.root?.message}</FieldError>
					</FieldGroup>
					<DialogFooter>
						<DialogClose render={<Button type='button' variant='outline' />}>{t('app.settings.workspaces.renameDialog.cancel')}</DialogClose>
						<Button disabled={rename.isPending} type='submit'>
							{rename.isPending ? <Spinner /> : null}
							{t('app.settings.workspaces.renameDialog.submit')}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

/** Deletes a workspace once its name is typed; the workspaces refetch on success. */
function DeleteWorkspaceDialog({ onOpenChange, workspace }: WorkspaceDialogProps) {
	const { t } = useTranslation();
	const deleteWorkspace = useDeleteWorkspace();
	const [typed, setTyped] = useState('');

	useEffect(() => {
		if (workspace) setTyped('');
	}, [workspace]);

	const name = workspace?.name ?? '';
	const confirmed = workspace !== null && typed.trim() === name.trim();

	const confirm = () => {
		if (!(workspace && confirmed)) return;
		deleteWorkspace.mutate(workspace.id, {
			onError: () => toast.add({ title: t('app.settings.workspaces.deleteDialog.failed'), type: 'error' }),
			onSuccess: () => onOpenChange(false),
		});
	};

	return (
		<AlertDialog onOpenChange={onOpenChange} open={workspace !== null}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('app.settings.workspaces.deleteDialog.title')}</AlertDialogTitle>
					<AlertDialogDescription>{t('app.settings.workspaces.deleteDialog.description', { name })}</AlertDialogDescription>
				</AlertDialogHeader>
				<Field>
					<FieldLabel htmlFor='delete-workspace-name'>{t('app.settings.workspaces.deleteDialog.typeName', { name })}</FieldLabel>
					<Input autoComplete='off' id='delete-workspace-name' onChange={event => setTyped(event.target.value)} value={typed} />
				</Field>
				<AlertDialogFooter>
					<AlertDialogCancel>{t('app.settings.workspaces.deleteDialog.cancel')}</AlertDialogCancel>
					<AlertDialogAction disabled={!confirmed || deleteWorkspace.isPending} onClick={confirm} variant='destructive'>
						{deleteWorkspace.isPending ? <Spinner /> : null}
						{t('app.settings.workspaces.deleteDialog.confirm')}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
