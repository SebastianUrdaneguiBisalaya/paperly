'use client';

import { type CitationHighlight, type DocumentSummary, documentUrlQuery, highlightQuery, toViewportRect } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@paperly/ui/components/empty';
import { Spinner } from '@paperly/ui/components/spinner';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon, FileWarningIcon } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { loadPdfjs } from '../../../_lib/pdf';

interface DocumentViewerProps {
	/** The cited blocks to highlight; empty for none. */
	readonly blocks: readonly string[];
	/** The document from the loaded list; `undefined` when it is beyond the loaded pages. */
	readonly document: DocumentSummary | undefined;
	readonly documentId: string;
	readonly onPageChange: (page: number) => void;
	/** The page in the URL; `null` opens the highlight's page, or the first one. */
	readonly page: number | null;
	readonly workspaceId: string;
}

/**
 * The original file rendered with pdf.js, one page at a time, with the cited
 * blocks highlighted. Blocks of scanned pages have no position, so their text
 * is shown below the page instead.
 */
export function DocumentViewer({ blocks, document, documentId, onPageChange, page, workspaceId }: DocumentViewerProps) {
	const { t } = useTranslation();
	if (document?.status === 'uploading' || document?.status === 'processing') {
		return <ViewerState icon={<Spinner />} title={t('app.viewer.processing.title')} description={t('app.viewer.processing.description')} />;
	}
	if (document?.status === 'failed') {
		return <ViewerState icon={<FileWarningIcon />} title={t('app.viewer.failed.title')} description={t('app.viewer.failed.description')} />;
	}
	return <PdfViewer blocks={blocks} documentId={documentId} key={documentId} onPageChange={onPageChange} page={page} workspaceId={workspaceId} />;
}

function PdfViewer({ blocks, documentId, onPageChange, page, workspaceId }: Omit<DocumentViewerProps, 'document'>) {
	const { t } = useTranslation();
	// The URL is read once per open document: a refetch would reload the PDF.
	const url = useQuery({ ...documentUrlQuery(workspaceId, documentId), refetchOnReconnect: false, refetchOnWindowFocus: false });
	const highlight = useQuery({ ...highlightQuery(workspaceId, documentId, blocks), enabled: blocks.length > 0 });
	const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
	const [failed, setFailed] = useState(false);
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
			<div className='flex items-center justify-center gap-2 border-b py-1.5 text-muted-foreground text-sm'>
				<Button aria-label={t('app.viewer.previous')} disabled={current <= 1} onClick={() => onPageChange(current - 1)} size='icon-sm' variant='ghost'>
					<ChevronLeftIcon />
				</Button>
				<span className='tabular-nums'>{t('app.viewer.page', { count: pdf.numPages, page: current })}</span>
				<Button aria-label={t('app.viewer.next')} disabled={current >= pdf.numPages} onClick={() => onPageChange(current + 1)} size='icon-sm' variant='ghost'>
					<ChevronRightIcon />
				</Button>
			</div>
			<div className='min-h-0 flex-1 overflow-auto bg-muted/40 p-4'>
				<PdfPage highlight={highlight.data} pageNumber={current} pdf={pdf} />
				{highlight.data?.text ? <CitedText text={highlight.data.text} /> : null}
			</div>
		</div>
	);
}

interface PdfPageProps {
	readonly highlight: CitationHighlight | undefined;
	readonly pageNumber: number;
	readonly pdf: PDFDocumentProxy;
}

/** One page on a canvas as wide as the panel, sharp on high-density screens, with the highlight boxes of that page on top. */
function PdfPage({ highlight, pageNumber, pdf }: PdfPageProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [width, setWidth] = useState(0);
	const [transform, setTransform] = useState<readonly number[] | null>(null);

	useEffect(() => {
		const element = containerRef.current;
		if (!element) return;
		const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry?.contentRect.width ?? 0)));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || width === 0) return;
		let cancelled = false;
		let cancelRender: (() => void) | undefined;
		void pdf
			.getPage(pageNumber)
			.then(page => {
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
				return task.promise;
			})
			// A cancelled render rejects; the next one replaces it.
			.catch(() => undefined);
		return () => {
			cancelled = true;
			cancelRender?.();
		};
	}, [pdf, pageNumber, width]);

	const boxes = highlight?.boxes.filter(box => box.page === pageNumber) ?? [];
	return (
		<div className='mx-auto w-full max-w-4xl' ref={containerRef}>
			<div className='relative w-fit bg-white shadow-sm'>
				<canvas ref={canvasRef} />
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
			</div>
		</div>
	);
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
