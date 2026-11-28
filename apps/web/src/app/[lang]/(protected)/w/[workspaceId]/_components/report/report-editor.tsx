'use client';

import { type ReportVersion, reportQuery, revisionAdapter, type SaveStatus, useAcceptRevision, useRejectRevision, useVersionCommits, versionQuery } from '@paperly/client';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Alert, AlertDescription } from '@paperly/ui/components/alert';
import { Button } from '@paperly/ui/components/button';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BlockNotesEditor, type BlockNotesInstance, useBlockNotes } from '@useblocknotes/react';
import '@useblocknotes/react/styles.css';
import { AlertCircleIcon, ArrowLeftIcon, HistoryIcon } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsBrowser } from '../../../../_lib/use-is-browser';
import { EditorAiPopover, EditorAskAiButton, RevisionActionsContext } from './editor-ai';
import { EDITOR_BLOCKS, EDITOR_INLINES } from './editor-blocks';
import { ExportPdfButton } from './export-pdf-button';
import { VersionsSheet } from './versions-sheet';

const EDITOR_COMPONENTS = { aiPopover: EditorAiPopover, askAiButton: EditorAskAiButton };

interface ReportEditorProps {
	readonly reportId: string;
	readonly workspaceId: string;
}

/**
 * The full-page report editor. It loads the current version once; a reload
 * (after a conflict or a restore) loads the latest one again and remounts the
 * editor.
 */
export function ReportEditor({ reportId, workspaceId }: ReportEditorProps) {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const report = useQuery(reportQuery(workspaceId, reportId));
	// The report is not prefetched on the server, so it shows the skeleton until hydrated (see `useIsBrowser`).
	const isBrowser = useIsBrowser();
	const [loaded, setLoaded] = useState<{ readonly generation: number; readonly versionId: string } | null>(null);
	const currentVersionId = report.data?.currentVersionId ?? null;

	useEffect(() => {
		if (loaded === null && currentVersionId) setLoaded({ generation: 0, versionId: currentVersionId });
	}, [currentVersionId, loaded]);

	const reload = useCallback(async () => {
		const fresh = await queryClient.fetchQuery({ ...reportQuery(workspaceId, reportId), staleTime: 0 });
		const versionId = fresh.currentVersionId;
		if (versionId) setLoaded(previous => ({ generation: (previous?.generation ?? 0) + 1, versionId }));
	}, [queryClient, reportId, workspaceId]);

	const version = useQuery({ ...versionQuery(workspaceId, reportId, loaded?.versionId ?? ''), enabled: loaded !== null });

	return (
		<div className='flex h-full flex-col'>
			{!isBrowser ? (
				<EditorSkeleton />
			) : report.isError || version.isError ? (
				<Notice text={report.error?.code === 'not_found' ? t('app.reports.panel.notFound') : t('app.reports.editor.loadFailed')} workspaceId={workspaceId} />
			) : report.data && !report.data.currentVersionId ? (
				<Notice text={report.data.status === 'failed' ? t('app.reports.panel.failed') : t('app.reports.editor.notReady')} workspaceId={workspaceId} />
			) : version.data && loaded ? (
				<LoadedEditor
					key={`${loaded.versionId}:${loaded.generation}`}
					onReload={reload}
					reportId={reportId}
					title={report.data?.title ?? ''}
					version={version.data}
					workspaceId={workspaceId}
				/>
			) : (
				<EditorSkeleton />
			)}
		</div>
	);
}

interface LoadedEditorProps {
	readonly onReload: () => Promise<void>;
	readonly reportId: string;
	readonly title: string;
	/** The version the editor starts from. */
	readonly version: ReportVersion;
	readonly workspaceId: string;
}

function LoadedEditor({ onReload, reportId, title, version, workspaceId }: LoadedEditorProps) {
	const { t } = useTranslation();
	const locale = useLocale();
	const commits = useVersionCommits(workspaceId, reportId, version.version);
	const accept = useAcceptRevision(workspaceId, reportId);
	const reject = useRejectRevision(workspaceId, reportId);
	const [versionsOpen, setVersionsOpen] = useState(false);
	const editorRef = useRef<BlockNotesInstance | null>(null);
	const revisionId = useRef<string | null>(null);
	const conflictShown = useRef(false);
	const { adopt, baseVersion, commit, settled, status } = commits;

	const showConflict = useCallback(() => {
		if (conflictShown.current) return;
		conflictShown.current = true;
		toast.add({ actionProps: { children: t('app.reports.editor.reload'), onClick: () => void onReload() }, timeout: 0, title: t('app.reports.editor.conflict'), type: 'warning' });
	}, [onReload, t]);

	/** Sends the pending edits and waits for every commit, so the AI and a restore see them. */
	const save = useCallback(async () => {
		editorRef.current?.flushChanges();
		await settled();
	}, [settled]);

	// Read once by the editor, on mount; its callbacks only read refs.
	const ai = useMemo(
		() =>
			revisionAdapter(workspaceId, reportId, {
				onError: error => (error.code === 'conflict' ? showConflict() : undefined),
				onStarted: id => {
					revisionId.current = id;
				},
				prepare: async () => {
					await save();
					return baseVersion();
				},
			}),
		[baseVersion, reportId, save, showConflict, workspaceId]
	);

	const editor = useBlockNotes({ ai, blocks: EDITOR_BLOCKS, initialDocument: version.content, inlines: EDITOR_INLINES, locale, onChange: commit });

	useEffect(() => {
		editorRef.current = editor;
	}, [editor]);

	useEffect(() => {
		if (status === 'conflict') showConflict();
	}, [showConflict, status]);

	const actions = useMemo(
		() => ({
			accept: () => {
				const id = revisionId.current;
				if (!id) return;
				accept.mutate(id, {
					onError: error => (error.code === 'conflict' ? showConflict() : toast.add({ title: t('app.reports.revision.acceptFailed'), type: 'error' })),
					onSuccess: saved => {
						adopt(saved.version, () => {
							editor.ai.accept();
							editor.flushChanges();
						});
						revisionId.current = null;
					},
				});
			},
			accepting: accept.isPending,
			reject: () => {
				editor.ai.reject();
				const id = revisionId.current;
				revisionId.current = null;
				// A revision still being written cannot be rejected yet; it then waits in the report panel.
				if (id) reject.mutate(id);
			},
		}),
		[accept, adopt, editor, reject, showConflict, t]
	);

	return (
		<RevisionActionsContext.Provider value={actions}>
			<header className='flex items-center gap-2 border-b px-3 py-2'>
				<Button nativeButton={false} render={<Link href={`/w/${workspaceId}?report=${reportId}`} />} size='icon-sm' title={t('app.reports.editor.back')} variant='ghost'>
					<ArrowLeftIcon />
					<span className='sr-only'>{t('app.reports.editor.back')}</span>
				</Button>
				<h1 className='min-w-0 flex-1 truncate font-medium text-sm'>{title}</h1>
				<SaveIndicator status={status} />
				<Button onClick={() => setVersionsOpen(true)} size='sm' variant='outline'>
					<HistoryIcon />
					{t('app.reports.versions.open')}
				</Button>
				<ExportPdfButton reportId={reportId} versionId={version.id} workspaceId={workspaceId} />
			</header>
			<div className='min-h-0 flex-1 overflow-y-auto'>
				<BlockNotesEditor
					className='mx-auto w-full max-w-3xl px-4 py-8 [--bn-accent-color:var(--primary)] [--bn-background:transparent] dark:[--bn-color-scheme:dark]'
					components={EDITOR_COMPONENTS}
					editor={editor}
				/>
			</div>
			<VersionsSheet
				currentVersionId={version.id}
				onBeforeRestore={save}
				onOpenChange={setVersionsOpen}
				onRestored={() => void onReload()}
				open={versionsOpen}
				reportId={reportId}
				workspaceId={workspaceId}
			/>
		</RevisionActionsContext.Provider>
	);
}

/** Whether the edits are saved. */
function SaveIndicator({ status }: { readonly status: SaveStatus }) {
	const { t } = useTranslation();
	if (status === 'saving')
		return (
			<span className='flex items-center gap-1 text-muted-foreground text-xs'>
				<Spinner />
				{t('app.reports.editor.saving')}
			</span>
		);
	if (status === 'saved') return <span className='text-muted-foreground text-xs'>{t('app.reports.editor.saved')}</span>;
	return <span className='text-destructive text-xs'>{status === 'conflict' ? t('app.reports.editor.conflict') : t('app.reports.editor.saveFailed')}</span>;
}

function Notice({ text, workspaceId }: { readonly text: string; readonly workspaceId: string }) {
	const { t } = useTranslation();
	return (
		<div className='mx-auto flex w-full max-w-xl flex-col gap-3 p-6'>
			<Alert variant='destructive'>
				<AlertCircleIcon />
				<AlertDescription>{text}</AlertDescription>
			</Alert>
			<Button className='self-start' nativeButton={false} render={<Link href={`/w/${workspaceId}`} />} variant='outline'>
				<ArrowLeftIcon />
				{t('app.reports.editor.back')}
			</Button>
		</div>
	);
}

/** A top bar, a title and paragraphs, the shape of the editor. */
function EditorSkeleton() {
	return (
		<>
			<div className='flex h-12 items-center gap-2 border-b px-3'>
				<Skeleton className='h-4 w-48' />
			</div>
			<div className='mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-8'>
				<Skeleton className='h-8 w-2/3' />
				<Skeleton className='h-4 w-full' />
				<Skeleton className='h-4 w-full' />
				<Skeleton className='h-4 w-4/5' />
			</div>
		</>
	);
}
