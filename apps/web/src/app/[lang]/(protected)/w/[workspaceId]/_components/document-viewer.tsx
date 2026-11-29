'use client';

import { type CitationHighlight, type DocumentSummary, documentUrlQuery, figuresQuery, highlightQuery, selectedLines, selectForChat, toViewportRect } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@paperly/ui/components/empty';
import { Spinner } from '@paperly/ui/components/spinner';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon, FileWarningIcon, ScanIcon, SparklesIcon } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { loadPdfjs } from '../../../_lib/pdf';
import { toastSelectionLimit } from './chat/selection-limit';
import { AreaSelector, FigureTargets, ImageSelectionBusy, useImageSelection } from './page-image-selection';

interface DocumentViewerProps {
	/** The cited blocks to highlight; empty for none. */
	readonly blocks: readonly string[];
	/** The document from the loaded list; `undefined` when it is beyond the loaded pages. */
	readonly document: DocumentSummary | undefined;
	readonly documentId: string;
	readonly onPageChange: (page: number) => void;
	/** The page in the URL; `null` opens the highlight's page, or the first one. */
	readonly page: number | null;
	/** Only shows the pages: no text, figure or area selection to ask the chat about. */
	readonly readOnly?: boolean;
	readonly workspaceId: string;
}

/**
 * The original file rendered with pdf.js, one page at a time, with the cited
 * blocks highlighted. Blocks of scanned pages have no position, so their text
 * is shown below the page instead. The text and the figures of digital pages
 * can be selected and asked about in the chat (scanned pages have no text or
 * figures to select), and so can any area of a page in "Select area" mode,
 * unless it is read-only.
 */
export function DocumentViewer({ blocks, document, documentId, onPageChange, page, readOnly = false, workspaceId }: DocumentViewerProps) {
	const { t } = useTranslation();
	if (document?.status === 'uploading' || document?.status === 'processing') {
		return <ViewerState icon={<Spinner />} title={t('app.viewer.processing.title')} description={t('app.viewer.processing.description')} />;
	}
	if (document?.status === 'failed') {
		return <ViewerState icon={<FileWarningIcon />} title={t('app.viewer.failed.title')} description={t('app.viewer.failed.description')} />;
	}
	return (
		<PdfViewer
			blocks={blocks}
			documentId={documentId}
			documentName={document?.name ?? t('app.viewer.untitled')}
			key={documentId}
			onPageChange={onPageChange}
			page={page}
			readOnly={readOnly}
			workspaceId={workspaceId}
		/>
	);
}

interface PdfViewerProps extends Omit<DocumentViewerProps, 'document' | 'readOnly'> {
	readonly documentName: string;
	readonly readOnly: boolean;
}

function PdfViewer({ blocks, documentId, documentName, onPageChange, page, readOnly, workspaceId }: PdfViewerProps) {
	const { t } = useTranslation();
	// The URL is read once per open document: a refetch would reload the PDF.
	const url = useQuery({ ...documentUrlQuery(workspaceId, documentId), refetchOnReconnect: false, refetchOnWindowFocus: false });
	const highlight = useQuery({ ...highlightQuery(workspaceId, documentId, blocks), enabled: blocks.length > 0 });
	const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
	const [failed, setFailed] = useState(false);
	const [selectingArea, setSelectingArea] = useState(false);
	const source = url.data?.url;

	useEffect(() => {
		if (!source) return;
		let cancelled = false;
		const task = loadPdfjs().then(pdfjs => pdfjs.getDocument({ url: source }));
		task.then(loading => loading.promise)
			.then(loaded => (cancelled ? null : setPdf(loaded)))
			.catch(() => (cancelled ? null : setFailed(true)));
		return () => {
			cancelled = true;
			void task.then(loading => loading.destroy());
		};
	}, [source]);

	if (url.isError || failed) return <ViewerState icon={<FileWarningIcon />} title={t('app.viewer.openFailed')} />;
	if (!pdf) return <ViewerState icon={<Spinner />} title={t('app.viewer.loading')} />;

	const current = Math.min(Math.max(page ?? highlight.data?.page ?? 1, 1), pdf.numPages);
	return (
		<div className='flex h-full min-h-0 flex-col'>
			<div className='relative flex items-center justify-center gap-2 border-b py-1.5 text-muted-foreground text-sm'>
				<Button aria-label={t('app.viewer.previous')} disabled={current <= 1} onClick={() => onPageChange(current - 1)} size='icon-sm' variant='ghost'>
					<ChevronLeftIcon />
				</Button>
				<span className='tabular-nums'>{t('app.viewer.page', { count: pdf.numPages, page: current })}</span>
				<Button aria-label={t('app.viewer.next')} disabled={current >= pdf.numPages} onClick={() => onPageChange(current + 1)} size='icon-sm' variant='ghost'>
					<ChevronRightIcon />
				</Button>
				{readOnly ? null : (
					<Button
						aria-pressed={selectingArea}
						className='absolute right-2'
						onClick={() => setSelectingArea(value => !value)}
						size='sm'
						title={t('app.viewer.selectAreaHint')}
						variant={selectingArea ? 'secondary' : 'ghost'}
					>
						<ScanIcon />
						{t('app.viewer.selectArea')}
					</Button>
				)}
			</div>
			<div className='min-h-0 flex-1 overflow-auto bg-muted/40 p-4'>
				<PdfPage
					documentId={documentId}
					documentName={documentName}
					highlight={highlight.data}
					onAreaDone={() => setSelectingArea(false)}
					pageNumber={current}
					pdf={pdf}
					readOnly={readOnly}
					selectingArea={selectingArea}
					workspaceId={workspaceId}
				/>
				{highlight.data?.text ? <CitedText text={highlight.data.text} /> : null}
			</div>
		</div>
	);
}

interface PdfPageProps {
	readonly documentId: string;
	readonly documentName: string;
	readonly highlight: CitationHighlight | undefined;
	/** Ends "Select area" mode, once an area is selected or Esc is pressed. */
	readonly onAreaDone: () => void;
	readonly pageNumber: number;
	readonly pdf: PDFDocumentProxy;
	readonly readOnly: boolean;
	/** Whether "Select area" mode is on. */
	readonly selectingArea: boolean;
	readonly workspaceId: string;
}

/**
 * One page on a canvas as wide as the panel, sharp on high-density screens,
 * with its text layer (selectable text, empty on scanned pages), its figures
 * (clickable) and the highlight boxes of that page on top.
 */
function PdfPage({ documentId, documentName, highlight, onAreaDone, pageNumber, pdf, readOnly, selectingArea, workspaceId }: PdfPageProps) {
	const { t } = useTranslation();
	const containerRef = useRef<HTMLDivElement>(null);
	const pageRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const textLayerRef = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(0);
	const [transform, setTransform] = useState<readonly number[] | null>(null);
	const selection = usePageSelection(textLayerRef, pageRef);
	const figures = useQuery({ ...figuresQuery(workspaceId, documentId, pageNumber), enabled: !readOnly });
	const image = useImageSelection({ canvasRef, documentId, documentName, page: pageNumber, workspaceId });

	useEffect(() => {
		const element = containerRef.current;
		if (!element) return;
		const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry?.contentRect.width ?? 0)));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		const textLayer = textLayerRef.current;
		const pageElement = pageRef.current;
		if (!canvas || !textLayer || !pageElement || width === 0) return;
		let cancelled = false;
		let cancelRender: (() => void) | undefined;
		let cancelText: (() => void) | undefined;
		void Promise.all([pdf.getPage(pageNumber), loadPdfjs()])
			.then(([page, pdfjs]) => {
				if (cancelled) return;
				const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
				const ratio = window.devicePixelRatio || 1;
				canvas.width = Math.floor(viewport.width * ratio);
				canvas.height = Math.floor(viewport.height * ratio);
				canvas.style.width = `${viewport.width}px`;
				canvas.style.height = `${viewport.height}px`;
				const task = page.render({ canvas, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0], viewport });
				cancelRender = () => task.cancel();
				setTransform(viewport.transform);
				// The text layer sizes itself and its text with this variable.
				pageElement.style.setProperty('--total-scale-factor', String(viewport.scale));
				textLayer.replaceChildren();
				const text = new pdfjs.TextLayer({ container: textLayer, textContentSource: page.streamTextContent(), viewport });
				cancelText = () => text.cancel();
				return Promise.all([task.promise, text.render()]);
			})
			// A cancelled render rejects; the next one replaces it.
			.catch(() => undefined);
		return () => {
			cancelled = true;
			cancelRender?.();
			cancelText?.();
		};
	}, [pdf, pageNumber, width]);

	const ask = () => {
		if (!selection) return;
		const limit = selectForChat({ documentId, documentName, kind: 'text', lines: selection.lines, page: pageNumber, text: selection.text });
		// Past the limit the text stays selected, so it can be asked about once a selection is removed.
		if (limit) return toastSelectionLimit(limit, t);
		selection.dismiss();
	};

	const boxes = highlight?.boxes.filter(box => box.page === pageNumber) ?? [];
	return (
		<div className='mx-auto w-full max-w-4xl' ref={containerRef}>
			<div className='relative w-fit bg-white shadow-sm' ref={pageRef}>
				<canvas ref={canvasRef} />
				<div className='textLayer' ref={textLayerRef} />
				{transform && figures.data ? <FigureTargets figures={figures.data} onSelect={(rect, blockId) => void image.select(rect, 'figure', blockId)} transform={transform} /> : null}
				{selectingArea ? (
					<AreaSelector
						onCancel={onAreaDone}
						onSelect={rect => {
							onAreaDone();
							void image.select(rect, 'area');
						}}
					/>
				) : null}
				{image.busy ? <ImageSelectionBusy /> : null}
				{transform
					? boxes.map(box => {
							const rect = toViewportRect(box.bbox, transform);
							return (
								<div
									className='pointer-events-none absolute rounded-sm bg-yellow-300/40 ring-1 ring-yellow-500/60 mix-blend-multiply'
									data-block-id={box.blockId}
									key={box.blockId}
									style={{ height: rect.height, left: rect.left, top: rect.top, width: rect.width }}
								/>
							);
						})
					: null}
				{selection && !readOnly ? (
					<Button
						className='absolute z-10 shadow-md'
						onClick={ask}
						// Keeps the selection when clicked.
						onMouseDown={event => event.preventDefault()}
						size='sm'
						style={{ left: selection.left, top: selection.top }}
					>
						<SparklesIcon />
						{t('app.viewer.askAi')}
					</Button>
				) : null}
			</div>
		</div>
	);
}

/** Pixels between the selection and the "Ask AI" button below it. */
const ASK_OFFSET = 6;

interface PageSelection {
	/** Hides the button until the next selection. */
	readonly dismiss: () => void;
	/** Where the button goes, in pixels from the page's top left corner. */
	readonly left: number;
	readonly lines: number;
	readonly text: string;
	readonly top: number;
}

/**
 * The text selected in a page's text layer, with where to show "Ask AI"
 * (below the last selected line). `null` when nothing in the page is selected.
 */
function usePageSelection(textLayerRef: RefObject<HTMLDivElement | null>, pageRef: RefObject<HTMLDivElement | null>): PageSelection | null {
	const [selection, setSelection] = useState<Omit<PageSelection, 'dismiss'> | null>(null);
	const dismiss = useCallback(() => setSelection(null), []);

	useEffect(() => {
		const read = () => {
			const current = window.getSelection();
			const layer = textLayerRef.current;
			const page = pageRef.current;
			if (!current || current.isCollapsed || current.rangeCount === 0 || !layer || !page) return setSelection(null);
			const range = current.getRangeAt(0);
			if (!layer.contains(range.commonAncestorContainer)) return setSelection(null);
			const picked = selectedLines(current.toString());
			if (!picked) return setSelection(null);
			const rects = range.getClientRects();
			const last = rects[rects.length - 1];
			if (!last) return setSelection(null);
			const box = page.getBoundingClientRect();
			// Under the start of the last line, so the button stays inside the page.
			setSelection({ ...picked, left: Math.max(0, last.left - box.left), top: last.bottom - box.top + ASK_OFFSET });
		};
		// Read once the mouse or the keyboard is done, not on every change while dragging.
		const clear = () => {
			if (window.getSelection()?.isCollapsed) setSelection(null);
		};
		document.addEventListener('mouseup', read);
		document.addEventListener('keyup', read);
		document.addEventListener('selectionchange', clear);
		return () => {
			document.removeEventListener('mouseup', read);
			document.removeEventListener('keyup', read);
			document.removeEventListener('selectionchange', clear);
		};
	}, [pageRef, textLayerRef]);

	return selection ? { ...selection, dismiss } : null;
}

/** The text of cited blocks on scanned pages, which have no position to highlight. */
function CitedText({ text }: { readonly text: string }) {
	const { t } = useTranslation();
	return (
		<section className='mx-auto mt-4 w-full max-w-4xl rounded-lg border bg-background p-4 text-sm'>
			<h3 className='mb-2 font-medium text-muted-foreground text-xs'>{t('app.viewer.citedText')}</h3>
			<p className='whitespace-pre-wrap'>{text}</p>
		</section>
	);
}

interface ViewerStateProps {
	readonly description?: string;
	readonly icon: ReactNode;
	readonly title: string;
}

/** Loading, processing or failed: the viewer has no page to show. */
function ViewerState({ description, icon, title }: ViewerStateProps) {
	return (
		<Empty className='h-full'>
			<EmptyHeader>
				<EmptyMedia variant='icon'>{icon}</EmptyMedia>
				<EmptyTitle>{title}</EmptyTitle>
				{description ? <EmptyDescription>{description}</EmptyDescription> : null}
			</EmptyHeader>
		</Empty>
	);
}
