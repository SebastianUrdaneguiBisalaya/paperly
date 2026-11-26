'use client';

import { type DocumentSummary, documentKeys, documentsQuery } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from '@paperly/ui/components/combobox';
import { Tabs, TabsList, TabsTrigger } from '@paperly/ui/components/tabs';
import { type InfiniteData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { FileTextIcon, XIcon } from 'lucide-react';
import { useDeferredValue, useEffect, useRef, useState } from 'react';
import type { DocumentTabs as DocumentTabsState } from '../../../_lib/use-document-tabs';

/** Width of a tab with its close button (`w-44`), to know how many fit. */
const TAB_WIDTH = 176;

/** Width of the `▾` button that opens the other documents. */
const MORE_WIDTH = 40;

interface DocumentTabsProps {
	readonly tabs: DocumentTabsState;
	readonly workspaceId: string;
}

/**
 * The open documents as closable tabs. When they do not fit, the active tab
 * stays visible and a last `▾` opens a search over every document of the
 * workspace.
 */
export function DocumentTabs({ tabs, workspaceId }: DocumentTabsProps) {
	const { t } = useTranslation();
	const nameOf = useDocumentNames(workspaceId);
	const [width, setWidth] = useState(0);
	const listRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const element = listRef.current;
		if (!element) return;
		const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	const overflows = width > 0 && tabs.tabs.length * TAB_WIDTH > width;
	const visible = overflows ? visibleTabs(tabs.tabs, tabs.active, Math.max(1, Math.floor((width - MORE_WIDTH) / TAB_WIDTH))) : tabs.tabs;

	return (
		<div className='flex min-w-0 items-center gap-1 border-b' ref={listRef}>
			<Tabs className='min-w-0 flex-1' onValueChange={value => (typeof value === 'string' ? tabs.open(value) : null)} value={tabs.active}>
				<TabsList className='h-10 w-full justify-start overflow-hidden' variant='line'>
					{visible.map(documentId => {
						const name = nameOf(documentId) ?? t('app.viewer.untitled');
						return (
							<div className='flex w-44 shrink-0 items-center' key={documentId}>
								<TabsTrigger className='min-w-0 justify-start' title={name} value={documentId}>
									<FileTextIcon />
									<span className='truncate'>{name}</span>
								</TabsTrigger>
								<Button aria-label={t('app.viewer.close', { name })} onClick={() => tabs.close(documentId)} size='icon-xs' variant='ghost'>
									<XIcon />
								</Button>
							</div>
						);
					})}
				</TabsList>
			</Tabs>
			{overflows ? <MoreDocuments onOpen={tabs.open} workspaceId={workspaceId} /> : null}
		</div>
	);
}

/**
 * The tabs that fit: the first ones, keeping the active tab visible in the
 * last slot when it would be hidden.
 */
export function visibleTabs(tabs: readonly string[], active: string | null, fit: number): readonly string[] {
	const first = tabs.slice(0, fit);
	if (active === null || first.includes(active) || !tabs.includes(active)) return first;
	return [...first.slice(0, fit - 1), active];
}

/** Searches every document of the workspace (server side, by name) and opens the picked one. */
function MoreDocuments({ onOpen, workspaceId }: { readonly onOpen: (documentId: string) => void; readonly workspaceId: string }) {
	const { t } = useTranslation();
	const [query, setQuery] = useState('');
	const q = useDeferredValue(query.trim());
	const results = useInfiniteQuery(documentsQuery(workspaceId, q));
	const items = results.data?.pages.flatMap(page => page.items) ?? [];

	return (
		<Combobox
			filter={null}
			itemToStringLabel={(document: DocumentSummary) => document.name}
			items={items}
			onInputValueChange={setQuery}
			onValueChange={(document: DocumentSummary | null) => (document ? onOpen(document.id) : null)}
		>
			<ComboboxTrigger aria-label={t('app.viewer.more')} render={<Button className='me-1' size='icon-sm' variant='ghost' />} />
			<ComboboxContent align='end' className='w-72'>
				<ComboboxInput placeholder={t('app.viewer.search')} showTrigger={false} />
				<ComboboxEmpty>{t('app.viewer.noResults')}</ComboboxEmpty>
				<ComboboxList>
					{(document: DocumentSummary) => (
						<ComboboxItem key={document.id} value={document}>
							<FileTextIcon />
							<span className='truncate'>{document.name}</span>
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}

/**
 * The name of a document from any documents list already loaded (the sidebar
 * or a search), since the open tabs may be beyond the loaded pages.
 */
function useDocumentNames(workspaceId: string): (documentId: string) => string | undefined {
	const queryClient = useQueryClient();
	// Subscribes to the list, so the names appear once it loads.
	useInfiniteQuery(documentsQuery(workspaceId));
	return documentId => {
		for (const [, data] of queryClient.getQueriesData<InfiniteData<{ readonly items: readonly DocumentSummary[] }>>({ queryKey: documentKeys.lists(workspaceId) })) {
			const found = data?.pages.flatMap(page => page.items).find(document => document.id === documentId);
			if (found) return found.name;
		}
		return undefined;
	};
}
