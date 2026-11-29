'use client';

import { type DocumentSummary, documentKeys, documentsQuery } from '@paperly/client';
import { type InfiniteData, useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

/**
 * Finds a document of the workspace in the loaded document lists (any page,
 * any filter), e.g. the name or status of an open tab; `undefined` when it is
 * not loaded yet. Subscribes to the list, so it updates once it loads.
 */
export function useDocumentLookup(workspaceId: string): (documentId: string) => DocumentSummary | undefined {
	const queryClient = useQueryClient();
	useInfiniteQuery(documentsQuery(workspaceId));
	return documentId => {
		for (const [, data] of queryClient.getQueriesData<InfiniteData<{ readonly items: readonly DocumentSummary[] }>>({ queryKey: documentKeys.lists(workspaceId) })) {
			const found = data?.pages.flatMap(page => page.items).find(document => document.id === documentId);
			if (found) return found;
		}
		return undefined;
	};
}

/** Why a question cannot be asked about the open tabs. */
export type TabsBlock = 'no_documents' | 'processing';

/**
 * Questions and reports need an open document, and at least one processed:
 * `processing` only when every open tab is known and none is `ready` yet
 * (the server checks again).
 */
export function tabsBlock(tabs: readonly string[], lookup: (documentId: string) => DocumentSummary | undefined): TabsBlock | null {
	if (tabs.length === 0) return 'no_documents';
	const statuses = tabs.map(id => lookup(id)?.status);
	return statuses.every(status => status !== undefined && status !== 'ready') ? 'processing' : null;
}
