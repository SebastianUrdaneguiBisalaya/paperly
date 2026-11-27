'use client';

import { conversationsQuery, DOCUMENT_CONTENT_TYPES, documentsQuery, reportsQuery, useAddDocuments } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from '@paperly/ui/components/command';
import { Kbd } from '@paperly/ui/components/kbd';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@paperly/ui/components/sidebar';
import { Spinner } from '@paperly/ui/components/spinner';
import { useInfiniteQuery } from '@tanstack/react-query';
import { formatHotkey } from '@usehotkeys/core';
import { useHotkeys } from '@usehotkeys/react';
import { FilePlusIcon, FileTextIcon, MessageSquareIcon, NotebookPenIcon, SearchIcon, SquarePenIcon } from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { useDropzone } from 'react-dropzone';
import { useDebouncedValue } from '../_lib/use-debounced-value';
import { useDocumentTabs } from '../_lib/use-document-tabs';
import { useOpenReport } from '../_lib/use-open-report';
import { useWorkspaceHref } from '../_lib/use-workspace-href';
import { NewReportDialog } from './sidebar-reports';

/** The shortcut that opens the search: ⌘K on macOS, Ctrl+K elsewhere. */
const SEARCH_HOTKEY = 'mod+k';

/** How long the query must stay the same before it is searched. */
const SEARCH_DEBOUNCE_MS = 250;

/** `react-dropzone`'s `accept`: the document content types with their extension. */
const ACCEPT = Object.fromEntries(DOCUMENT_CONTENT_TYPES.map(type => [type, ['.pdf']]));

/**
 * The "Search" button of the sidebar inside a workspace, and the ⌘K dialog it
 * opens: the documents, chats and reports of the workspace that match the
 * query, searched on the server so items not loaded in the sidebar are found
 * too, plus quick actions (new chat, upload, new report).
 */
export function CommandSearch() {
	const params = useParams();
	const workspaceId = typeof params.workspaceId === 'string' ? params.workspaceId : null;
	if (!workspaceId) return null;
	return <WorkspaceSearch conversationId={typeof params.conversationId === 'string' ? params.conversationId : null} workspaceId={workspaceId} />;
}

interface WorkspaceSearchProps {
	/** The open conversation, which a new report can be written from. */
	readonly conversationId: string | null;
	readonly workspaceId: string;
}

function WorkspaceSearch({ conversationId, workspaceId }: WorkspaceSearchProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const href = useWorkspaceHref();
	const tabs = useDocumentTabs();
	const report = useOpenReport(workspaceId);
	const { add } = useAddDocuments(workspaceId);
	const { getInputProps, open: openFilePicker } = useDropzone({ accept: ACCEPT, noDrag: true, onDrop: (accepted, rejected) => add([...accepted, ...rejected.map(rejection => rejection.file)]) });
	const [open, setOpen] = useState(false);
	const [creatingReport, setCreatingReport] = useState(false);
	const hotkey = useHotkeyLabel(SEARCH_HOTKEY);

	useHotkeys(SEARCH_HOTKEY, () => setOpen(current => !current), { ignoreInputs: false, label: t('app.search.open'), preventDefault: true });

	/** Closes the dialog, then runs the chosen item. */
	const select = (run: () => void) => () => {
		setOpen(false);
		run();
	};

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton className='border border-sidebar-border' onClick={() => setOpen(true)} tooltip={t('app.search.open')}>
					<SearchIcon />
					<span className='flex-1'>{t('app.search.open')}</span>
					{hotkey ? <Kbd className='group-data-[collapsible=icon]:hidden'>{hotkey}</Kbd> : null}
				</SidebarMenuButton>
			</SidebarMenuItem>
			<input {...getInputProps()} />
			<CommandDialog description={t('app.search.description')} onOpenChange={setOpen} open={open} title={t('app.search.title')}>
				{open ? (
					<SearchResults
						onNewChat={select(() => router.push(href(`/w/${workspaceId}`)))}
						onNewReport={select(() => setCreatingReport(true))}
						onOpenChat={id => select(() => router.push(href(`/w/${workspaceId}/c/${id}`)))()}
						onOpenDocument={id => select(() => tabs.open(id))()}
						onOpenReport={id => select(() => report.open(id))()}
						onUpload={select(openFilePicker)}
						workspaceId={workspaceId}
					/>
				) : null}
			</CommandDialog>
			<NewReportDialog conversationId={conversationId} onCreated={report.open} onOpenChange={setCreatingReport} open={creatingReport} workspaceId={workspaceId} />
		</SidebarMenu>
	);
}

interface SearchResultsProps {
	readonly onNewChat: () => void;
	readonly onNewReport: () => void;
	readonly onOpenChat: (conversationId: string) => void;
	readonly onOpenDocument: (documentId: string) => void;
	readonly onOpenReport: (reportId: string) => void;
	readonly onUpload: () => void;
	readonly workspaceId: string;
}

/**
 * The query input with the results grouped by type and the quick actions.
 * Mounted only while the dialog is open, so the query starts empty each time.
 */
function SearchResults({ onNewChat, onNewReport, onOpenChat, onOpenDocument, onOpenReport, onUpload, workspaceId }: SearchResultsProps) {
	const { t } = useTranslation();
	const [query, setQuery] = useState('');
	const q = useDebouncedValue(query.trim(), SEARCH_DEBOUNCE_MS);
	const documents = useInfiniteQuery(documentsQuery(workspaceId, q));
	const conversations = useInfiniteQuery(conversationsQuery(workspaceId, q));
	const reports = useInfiniteQuery(reportsQuery(workspaceId, q));

	const documentItems = documents.data?.pages[0]?.items ?? [];
	const conversationItems = conversations.data?.pages[0]?.items ?? [];
	const reportItems = reports.data?.pages[0]?.items ?? [];
	const searching = query.trim() !== q || documents.isFetching || conversations.isFetching || reports.isFetching;
	const found = documentItems.length + conversationItems.length + reportItems.length > 0;

	return (
		// The server filters by `q`; cmdk only keeps the keyboard navigation.
		<Command shouldFilter={false}>
			<CommandInput onValueChange={setQuery} placeholder={t('app.search.placeholder')} value={query} />
			<CommandList className='pt-1'>
				{!found && searching ? (
					<div className='flex justify-center py-6'>
						<Spinner aria-label={t('app.search.searching')} />
					</div>
				) : null}
				{!(found || searching) ? <CommandEmpty>{t('app.search.empty')}</CommandEmpty> : null}
				{documentItems.length > 0 ? (
					<CommandGroup heading={t('app.sidebar.documents')}>
						{documentItems.map(document => (
							<CommandItem key={document.id} onSelect={() => onOpenDocument(document.id)} value={`document:${document.id}`}>
								<FileTextIcon />
								<span className='truncate'>{document.name}</span>
							</CommandItem>
						))}
					</CommandGroup>
				) : null}
				{conversationItems.length > 0 ? (
					<CommandGroup heading={t('app.sidebar.chats')}>
						{conversationItems.map(conversation => (
							<CommandItem key={conversation.id} onSelect={() => onOpenChat(conversation.id)} value={`chat:${conversation.id}`}>
								<MessageSquareIcon />
								<span className='truncate'>{conversation.title ?? t('app.chat.untitled')}</span>
							</CommandItem>
						))}
					</CommandGroup>
				) : null}
				{reportItems.length > 0 ? (
					<CommandGroup heading={t('app.sidebar.reports')}>
						{reportItems.map(item => (
							<CommandItem key={item.id} onSelect={() => onOpenReport(item.id)} value={`report:${item.id}`}>
								<NotebookPenIcon />
								<span className='truncate'>{item.title}</span>
							</CommandItem>
						))}
					</CommandGroup>
				) : null}
				<CommandSeparator className='my-1' />
				<CommandGroup heading={t('app.search.actions')}>
					<CommandItem onSelect={onNewChat} value='action:new-chat'>
						<SquarePenIcon />
						{t('app.chat.newChat')}
					</CommandItem>
					<CommandItem onSelect={onUpload} value='action:upload'>
						<FilePlusIcon />
						{t('app.documents.add')}
					</CommandItem>
					<CommandItem onSelect={onNewReport} value='action:new-report'>
						<NotebookPenIcon />
						{t('app.reports.newReport')}
					</CommandItem>
				</CommandGroup>
			</CommandList>
		</Command>
	);
}

/** Never changes: the platform is fixed for the page. */
const subscribeNever = () => () => undefined;

/**
 * A combo as the user's platform writes it (`⌘K` or `Ctrl+K`). Empty on the
 * server and while hydrating, since the platform is only known in the browser.
 */
function useHotkeyLabel(combo: string): string {
	return useSyncExternalStore(
		subscribeNever,
		() => formatHotkey(combo),
		() => ''
	);
}
