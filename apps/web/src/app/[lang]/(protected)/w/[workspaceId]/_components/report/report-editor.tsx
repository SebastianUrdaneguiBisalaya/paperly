'use client';

import {
	type PendingRevision,
	pendingRevisionQuery,
	type ReportVersion,
	reportQuery,
	revisionAdapter,
	type SaveStatus,
	useAcceptRevision,
	useRejectRevision,
	useVersionCommits,
	versionQuery,
} from '@paperly/client';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Alert, AlertDescription } from '@paperly/ui/components/alert';
import { Button } from '@paperly/ui/components/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@paperly/ui/components/empty';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BlockNotesEditor, type BlockNotesInstance, useBlockNotes } from '@useblocknotes/react';
import '@useblocknotes/react/styles.css';
import { AlertCircleIcon, ArrowLeftIcon, HistoryIcon, SaveIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useIsBrowser } from '../../../../_lib/use-is-browser';
import { EditorAiPopover, EditorAskAiButton, RevisionActionsContext, UnsavedChangesContext } from './editor-ai';
import { EDITOR_BLOCKS, EDITOR_INLINES } from './editor-blocks';
import { ExportPdfButton } from './export-pdf-button';
import { RevisionReview } from './revision-review';
import { VersionsSheet } from './versions-sheet';

const EDITOR_COMPONENTS = { aiPopover: EditorAiPopover, askAiButton: EditorAskAiButton };

/** Milliseconds without edits before the editor emits them (the library default is 500). */
const CHANGE_DEBOUNCE_MS = 150;

interface ReportEditorProps {
	readonly reportId: string;
	readonly workspaceId: string;
}

/**
 * The full-page report editor. While the report is written it says so and
 * opens once it is ready. It loads the current version once; a reload (after
 * a conflict, a restore or an accepted AI change) loads the latest one again
 * and remounts the editor.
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
				report.data.status === 'failed' ? (
					<Notice text={t('app.reports.panel.failed')} workspaceId={workspaceId} />
				) : (
					<Generating />
				)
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
	const commits = useVersionCommits(workspaceId, reportId, version.version, version.content);
	const accept = useAcceptRevision(workspaceId, reportId);
	const reject = useRejectRevision(workspaceId, reportId);
	const [versionsOpen, setVersionsOpen] = useState(false);
	const editorRef = useRef<BlockNotesInstance | null>(null);
	const revisionId = useRef<string | null>(null);
	// The revision this editor asked for, which the editor itself reviews; any other pending one (e.g. from the chat) is reviewed as a diff.
	const [ownRevisionId, setOwnRevisionId] = useState<string | null>(null);
	const pending = useQuery(pendingRevisionQuery(workspaceId, reportId));
	// Saving refetches the report, so its current version is the last saved one; the editor was loaded with an older one.
	const current = useQuery(reportQuery(workspaceId, reportId));
	const exportVersionId = current.data?.currentVersionId ?? version.id;
	const external = pending.data && pending.data.id !== ownRevisionId && pending.data.baseVersionId === version.id ? pending.data : null;
	useRevisionFailureToast(pending.isSuccess ? external : undefined);
	const conflictShown = useRef(false);
	const { adopt, baseVersion, dirty, record, save: saveChanges, status } = commits;
	const router = useRouter();

	const showConflict = useCallback(() => {
		if (conflictShown.current) return;
		conflictShown.current = true;
		toast.add({ actionProps: { children: t('app.reports.editor.reload'), onClick: () => void onReload() }, timeout: 0, title: t('app.reports.editor.conflict'), type: 'warning' });
	}, [onReload, t]);

	/** Saves the edits as a new version, including those the editor has not emitted yet. Resolves `true` once all are saved. */
	const save = useCallback(async () => {
		editorRef.current?.flushChanges();
		return await saveChanges();
	}, [saveChanges]);

	useLeaveWarning(dirty);

	/** Leaves for the workspace; with unsaved changes, a toast asks first. */
	const leave = useCallback(() => {
		const href = `/w/${workspaceId}`;
		if (!dirty) return router.push(href);
		const id = toast.add({
			actionProps: {
				children: t('app.reports.editor.saveAndLeave'),
				onClick: () => {
					toast.close(id);
					// A failed save keeps the user here; the header shows why.
					void save().then(saved => (saved ? router.push(href) : undefined));
				},
			},
			description: (
				<Button
					className='h-auto p-0'
					onClick={() => {
						toast.close(id);
						router.push(href);
					}}
					size='sm'
					variant='link'
				>
					{t('app.reports.editor.leaveWithoutSaving')}
				</Button>
			),
			timeout: 0,
			title: t('app.reports.editor.unsavedTitle'),
			type: 'warning',
		});
	}, [dirty, router, save, t, workspaceId]);

	// Read once by the editor, on mount; its callbacks only read refs.
	const ai = useMemo(
		() =>
			revisionAdapter(workspaceId, reportId, {
				onError: error => (error.code === 'conflict' ? showConflict() : undefined),
				onStarted: id => {
					revisionId.current = id;
					setOwnRevisionId(id);
				},
				prepare: async () => {
					// "Ask AI" waits for a save; this only saves edits typed right before asking, which the editor had not emitted yet.
					await save();
					return baseVersion();
				},
			}),
		[baseVersion, reportId, save, showConflict, workspaceId]
	);

	const editor = useBlockNotes({
		ai,
		blocks: EDITOR_BLOCKS,
		// Edits are only kept until the user saves, so they can be emitted soon and enable "Save" right away.
		changeDebounceMs: CHANGE_DEBOUNCE_MS,
		initialDocument: version.content,
		inlines: EDITOR_INLINES,
		locale,
		onChange: record,
	});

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
				// A revision still being written cannot be rejected yet; it then waits as a pending change to review.
				if (id) reject.mutate(id);
			},
		}),
		[accept, adopt, editor, reject, showConflict, t]
	);

	return (
		<RevisionActionsContext.Provider value={actions}>
			<UnsavedChangesContext.Provider value={dirty}>
				<header className='flex items-center gap-2 border-b px-3 py-2'>
					<Button onClick={leave} size='icon-sm' title={t('app.reports.editor.back')} variant='ghost'>
						<ArrowLeftIcon />
						<span className='sr-only'>{t('app.reports.editor.back')}</span>
					</Button>
					<h1 className='min-w-0 flex-1 truncate font-medium text-sm'>{title}</h1>
					<SaveIndicator status={status} />
					<Button disabled={!dirty} onClick={() => void save()} size='sm'>
						{status === 'saving' ? <Spinner /> : <SaveIcon />}
						{t('app.reports.editor.save')}
					</Button>
					<Button onClick={() => setVersionsOpen(true)} size='sm' variant='outline'>
						<HistoryIcon />
						{t('app.reports.versions.open')}
					</Button>
					<ExportPdfButton reportId={reportId} versionId={exportVersionId} workspaceId={workspaceId} />
				</header>
				<div className='min-h-0 flex-1 overflow-y-auto'>
					{external?.status === 'generating' ? (
						<Alert className='mx-auto mt-4 w-[calc(100%-2rem)] max-w-3xl'>
							<Spinner />
							<AlertDescription>{t('app.reports.panel.revising')}</AlertDescription>
						</Alert>
					) : null}
					{external?.status === 'ready' ? (
						<div className='mx-auto w-full max-w-3xl px-4 py-8'>
							<RevisionReview base={version.content} onAccepted={() => void onReload()} reportId={reportId} revision={external} unsaved={dirty} workspaceId={workspaceId} />
						</div>
					) : null}
					{/* Hidden, not unmounted, while an AI change is reviewed, so the editor keeps its state. */}
					<BlockNotesEditor
						className={`mx-auto w-full max-w-3xl px-4 py-8 [--bn-accent-color:var(--primary)] [--bn-background:transparent] [--bn-menu-active-background:var(--accent)] [--bn-menu-background:var(--popover)] [--bn-menu-border-color:var(--border)] [--bn-menu-color:var(--popover-foreground)] dark:[--bn-color-scheme:dark] ${external?.status === 'ready' ? 'hidden' : ''}`}
						components={EDITOR_COMPONENTS}
						editor={editor}
					/>
				</div>
				<VersionsSheet
					currentVersionId={version.id}
					onOpenChange={setVersionsOpen}
					onRestored={() => void onReload()}
					open={versionsOpen}
					reportId={reportId}
					unsaved={dirty}
					workspaceId={workspaceId}
				/>
			</UnsavedChangesContext.Provider>
		</RevisionActionsContext.Provider>
	);
}

/**
 * Tells the user when an AI change asked elsewhere (e.g. from the chat) fails
 * while the editor is open. A failure already there when it opens is old news
 * and is not shown again.
 */
function useRevisionFailureToast(revision: PendingRevision | null | undefined) {
	const { t } = useTranslation();
	const seen = useRef<string | null | undefined>(undefined);

	useEffect(() => {
		if (revision === undefined) return;
		const failedId = revision?.status === 'failed' ? revision.id : null;
		if (seen.current !== undefined && failedId !== null && failedId !== seen.current) toast.add({ title: t('app.reports.revision.failed'), type: 'error' });
		if (seen.current === undefined || failedId !== null) seen.current = failedId;
	}, [revision, t]);
}

/** The report is still being written; the page opens the editor once it is ready. */
function Generating() {
	const { t } = useTranslation();
	return (
		<Empty className='h-full'>
			<EmptyHeader>
				<EmptyMedia variant='icon'>
					<Spinner />
				</EmptyMedia>
				<EmptyDescription>{t('app.reports.panel.generating')}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

/** While there are unsaved changes, closing or reloading the tab asks first (the browser's own dialog). */
function useLeaveWarning(unsaved: boolean) {
	useEffect(() => {
		if (!unsaved) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	}, [unsaved]);
}

/** Whether the edits are saved. */
function SaveIndicator({ status }: { readonly status: SaveStatus }) {
	const { t } = useTranslation();
	if (status === 'saving') return <span className='text-muted-foreground text-xs'>{t('app.reports.editor.saving')}</span>;
	if (status === 'unsaved') return <span className='text-muted-foreground text-xs'>{t('app.reports.editor.unsaved')}</span>;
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
