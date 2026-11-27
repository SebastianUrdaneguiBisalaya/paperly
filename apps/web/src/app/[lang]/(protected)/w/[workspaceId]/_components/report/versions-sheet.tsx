'use client';

import { useRestoreVersion, type VersionSummary, versionQuery, versionsQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { reportMarkdown } from '@paperly/report-blocks';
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
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@paperly/ui/components/sheet';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ArrowLeftIcon, HistoryIcon } from 'lucide-react';
import { useState } from 'react';
import { Streamdown } from 'streamdown';
import { useLoadMore } from '../../../../_lib/use-load-more';

interface VersionsSheetProps {
	/** The version the editor shows; it cannot be restored. */
	readonly currentVersionId: string | null;
	/** Saves the editor's pending edits before a restore. */
	readonly onBeforeRestore: () => Promise<void>;
	readonly onOpenChange: (open: boolean) => void;
	/** Reloads the editor with the restored version. */
	readonly onRestored: () => void;
	readonly open: boolean;
	readonly reportId: string;
	readonly workspaceId: string;
}

/** The history of a report, newest first and loading more on scroll; a version opens read-only and can be restored. */
export function VersionsSheet({ currentVersionId, onBeforeRestore, onOpenChange, onRestored, open, reportId, workspaceId }: VersionsSheetProps) {
	const { t } = useTranslation();
	const [selected, setSelected] = useState<VersionSummary | null>(null);

	return (
		<Sheet
			onOpenChange={next => {
				onOpenChange(next);
				if (!next) setSelected(null);
			}}
			open={open}
		>
			<SheetContent className='w-full gap-0 sm:max-w-lg' side='right'>
				<SheetHeader>
					<SheetTitle>{t('app.reports.versions.title')}</SheetTitle>
				</SheetHeader>
				<div className='min-h-0 flex-1 overflow-y-auto px-4 pb-4'>
					{selected ? (
						<VersionView
							current={selected.id === currentVersionId}
							onBack={() => setSelected(null)}
							onBeforeRestore={onBeforeRestore}
							onRestored={() => {
								setSelected(null);
								onOpenChange(false);
								onRestored();
							}}
							reportId={reportId}
							version={selected}
							workspaceId={workspaceId}
						/>
					) : (
						<VersionList onSelect={setSelected} reportId={reportId} workspaceId={workspaceId} />
					)}
				</div>
			</SheetContent>
		</Sheet>
	);
}

interface VersionListProps {
	readonly onSelect: (version: VersionSummary) => void;
	readonly reportId: string;
	readonly workspaceId: string;
}

function VersionList({ onSelect, reportId, workspaceId }: VersionListProps) {
	const { i18n, t } = useTranslation();
	const versions = useInfiniteQuery(versionsQuery(workspaceId, reportId));
	const loadMoreRef = useLoadMore(() => void versions.fetchNextPage(), versions.hasNextPage && !versions.isFetchingNextPage);
	const items = versions.data?.pages.flatMap(page => page.items) ?? [];
	const date = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });

	if (versions.isError) return <p className='text-destructive text-sm'>{t('app.reports.versions.loadFailed')}</p>;
	return (
		<ul className='flex flex-col gap-1'>
			{versions.isPending ? (
				<li className='flex flex-col gap-1'>
					<ListSkeleton />
				</li>
			) : null}
			{items.map(version => (
				<li key={version.id}>
					<button className='flex w-full flex-col gap-1 rounded-md px-2 py-2 text-left hover:bg-muted' onClick={() => onSelect(version)} type='button'>
						<span className='flex items-center gap-2'>
							<span className='font-medium text-sm'>{t('app.reports.versions.version', { version: version.version })}</span>
							<Badge variant={version.origin === 'user_edit' ? 'outline' : 'secondary'}>{t(`app.reports.versions.origin.${version.origin}`)}</Badge>
							<span className='ml-auto text-muted-foreground text-xs'>{date.format(version.createdAt)}</span>
						</span>
						{version.message ? <span className='line-clamp-2 text-muted-foreground text-xs'>{version.message}</span> : null}
					</button>
				</li>
			))}
			{versions.isFetchingNextPage ? (
				<li className='flex flex-col gap-1'>
					<ListSkeleton />
				</li>
			) : null}
			<li aria-hidden ref={loadMoreRef} />
		</ul>
	);
}

interface VersionViewProps {
	/** Whether it is the current version, which is not restored. */
	readonly current: boolean;
	readonly onBack: () => void;
	readonly onBeforeRestore: () => Promise<void>;
	readonly onRestored: () => void;
	readonly reportId: string;
	readonly version: VersionSummary;
	readonly workspaceId: string;
}

/** A version read-only, with Restore behind a confirmation. */
function VersionView({ current, onBack, onBeforeRestore, onRestored, reportId, version, workspaceId }: VersionViewProps) {
	const { t } = useTranslation();
	const detail = useQuery(versionQuery(workspaceId, reportId, version.id));
	const restore = useRestoreVersion(workspaceId, reportId);
	const [confirming, setConfirming] = useState(false);

	const confirm = async () => {
		await onBeforeRestore();
		restore.mutate(version.id, {
			onError: () => toast.add({ title: t('app.reports.versions.restoreFailed'), type: 'error' }),
			onSuccess: () => {
				setConfirming(false);
				onRestored();
			},
		});
	};

	return (
		<div className='flex flex-col gap-3'>
			<div className='flex items-center gap-2'>
				<Button onClick={onBack} size='sm' variant='ghost'>
					<ArrowLeftIcon />
					{t('app.reports.versions.back')}
				</Button>
				{current ? null : (
					<Button className='ml-auto' onClick={() => setConfirming(true)} size='sm' variant='outline'>
						<HistoryIcon />
						{t('app.reports.versions.restore')}
					</Button>
				)}
			</div>
			<p className='font-medium text-sm'>{t('app.reports.versions.version', { version: version.version })}</p>
			{detail.isPending ? (
				<ListSkeleton />
			) : detail.isError ? (
				<p className='text-destructive text-sm'>{t('app.reports.versions.loadFailed')}</p>
			) : (
				<Streamdown>{reportMarkdown(detail.data.content)}</Streamdown>
			)}
			<AlertDialog onOpenChange={setConfirming} open={confirming}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('app.reports.versions.restoreDialog.title')}</AlertDialogTitle>
						<AlertDialogDescription>{t('app.reports.versions.restoreDialog.description', { version: version.version })}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>{t('app.reports.versions.restoreDialog.cancel')}</AlertDialogCancel>
						<AlertDialogAction disabled={restore.isPending} onClick={() => void confirm()}>
							{restore.isPending ? <Spinner /> : null}
							{t('app.reports.versions.restoreDialog.confirm')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}

/** Three rows, the shape of the versions. */
function ListSkeleton() {
	return (
		<>
			<Skeleton className='h-10 w-full' />
			<Skeleton className='h-10 w-full' />
			<Skeleton className='h-10 w-full' />
		</>
	);
}
