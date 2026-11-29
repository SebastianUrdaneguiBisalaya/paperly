'use client';

import { parseAsArrayOf, parseAsInteger, parseAsString, useQueryStates } from 'nuqs';
import { useCallback } from 'react';

/** The viewer's state in the URL: open tabs (`?docs=`), active document (`?doc=`), page (`?page=`) and the highlighted blocks (`?blocks=`). */
const viewerParams = {
	blocks: parseAsArrayOf(parseAsString).withDefault([]),
	doc: parseAsString,
	docs: parseAsArrayOf(parseAsString).withDefault([]),
	page: parseAsInteger,
};

/** The open documents and how to change them. */
export interface DocumentTabs {
	/** The active document; `null` when none is open. */
	readonly active: string | null;
	/** The cited blocks to highlight in the active document. */
	readonly blocks: readonly string[];
	readonly close: (documentId: string) => void;
	/** Leaves the tabs open with none active, e.g. when the mobile drawer closes. */
	readonly dismiss: () => void;
	/** Opens a document as the active tab, optionally at a page with blocks highlighted (e.g. from a citation). */
	readonly open: (documentId: string, at?: { readonly blocks?: readonly string[]; readonly page?: number }) => void;
	/** Opens several documents after the open tabs; the first of them becomes active. */
	readonly openAll: (documentIds: readonly string[]) => void;
	/** The page of the active document; `null` for the first one or the highlight's. */
	readonly page: number | null;
	/** Opens exactly these documents, e.g. those of a conversation; the active tab stays when it is one of them. */
	readonly replace: (documentIds: readonly string[]) => void;
	readonly setPage: (page: number) => void;
	/** The open documents, in tab order; the active one is always included. */
	readonly tabs: readonly string[];
}

/**
 * The document tabs of the workspace view, kept in the URL so a link reopens
 * the same documents, page and highlight.
 */
export function useDocumentTabs(): DocumentTabs {
	const [state, setState] = useQueryStates(viewerParams);
	const tabs = state.doc && !state.docs.includes(state.doc) ? [...state.docs, state.doc] : state.docs;

	const open = useCallback<DocumentTabs['open']>(
		(documentId, at) =>
			void setState(current => ({
				blocks: at?.blocks ? [...at.blocks] : [],
				doc: documentId,
				docs: current.docs.includes(documentId) ? current.docs : [...current.docs, documentId],
				page: at?.page ?? null,
			})),
		[setState]
	);

	const close = useCallback<DocumentTabs['close']>(
		documentId =>
			void setState(current => {
				const docs = current.docs.filter(id => id !== documentId);
				if (current.doc !== documentId) return { docs };
				const index = current.docs.indexOf(documentId);
				// The neighbour tab becomes active, as in a browser.
				return { blocks: [], doc: docs[Math.min(index, docs.length - 1)] ?? null, docs, page: null };
			}),
		[setState]
	);

	const openAll = useCallback<DocumentTabs['openAll']>(
		documentIds =>
			void setState(current => {
				const [first] = documentIds;
				if (first === undefined) return {};
				return { blocks: [], doc: first, docs: [...current.docs, ...documentIds.filter(id => !current.docs.includes(id))], page: null };
			}),
		[setState]
	);

	const replace = useCallback<DocumentTabs['replace']>(
		documentIds =>
			void setState(current => (current.doc && documentIds.includes(current.doc) ? { docs: [...documentIds] } : { blocks: [], doc: documentIds[0] ?? null, docs: [...documentIds], page: null })),
		[setState]
	);

	const setPage = useCallback((page: number) => void setState({ page }), [setState]);
	const dismiss = useCallback(() => void setState({ blocks: [], doc: null, page: null }), [setState]);

	return { active: state.doc, blocks: state.blocks, close, dismiss, open, openAll, page: state.page, replace, setPage, tabs };
}
