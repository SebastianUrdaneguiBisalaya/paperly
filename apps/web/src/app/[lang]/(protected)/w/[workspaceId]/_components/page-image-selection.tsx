'use client';

import { chatSelectionLimit, type PageFigure, selectForChat, toViewportRect, uploadSelectionImage } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { type PointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { toastSelectionLimit } from './chat/selection-limit';

/** A rectangle on the rendered page, in CSS pixels from its top left corner. */
interface PageRect {
	readonly height: number;
	readonly left: number;
	readonly top: number;
	readonly width: number;
}

/** Smallest area (CSS pixels per side) worth asking about; smaller drags are clicks. */
const MIN_AREA_SIZE = 8;

/** Crops a rectangle of the rendered page as PNG, at the canvas's own resolution. */
function cropPage(canvas: HTMLCanvasElement, rect: PageRect): Promise<Blob | null> {
	const ratio = canvas.width / canvas.clientWidth;
	const crop = document.createElement('canvas');
	crop.width = Math.max(1, Math.round(rect.width * ratio));
	crop.height = Math.max(1, Math.round(rect.height * ratio));
	crop.getContext('2d')?.drawImage(canvas, rect.left * ratio, rect.top * ratio, crop.width, crop.height, 0, 0, crop.width, crop.height);
	return new Promise(resolve => crop.toBlob(resolve, 'image/png'));
}

interface ImageSelectionTarget {
	readonly canvasRef: RefObject<HTMLCanvasElement | null>;
	readonly documentId: string;
	readonly documentName: string;
	readonly page: number;
	readonly workspaceId: string;
}

/**
 * Selects a figure or an area of the page for the chat: crops it from the
 * rendered page, uploads it and adds it to the composer's selections. When
 * the question already has the most selections or images, nothing is uploaded
 * and the user is told why.
 *
 * @returns `select`, and whether an image is being prepared.
 */
export function useImageSelection({ canvasRef, documentId, documentName, page, workspaceId }: ImageSelectionTarget) {
	const { t } = useTranslation();
	const [busy, setBusy] = useState(false);

	const select = useCallback(
		async (rect: PageRect, source: 'figure' | 'area', blockId?: string) => {
			const canvas = canvasRef.current;
			if (!canvas || busy) return;
			const limit = chatSelectionLimit('image');
			if (limit) return toastSelectionLimit(limit, t);
			setBusy(true);
			try {
				const image = await cropPage(canvas, rect);
				if (!image) throw new Error('The page could not be cropped.');
				const key = await uploadSelectionImage(workspaceId, documentId, image);
				// Another selection may have been added while this one was uploading.
				const added = selectForChat({ ...(blockId ? { blockId } : {}), description: null, documentId, documentName, key, kind: 'image', page, source });
				if (added) toastSelectionLimit(added, t);
			} catch {
				toast.add({ title: t('app.viewer.selectFailed'), type: 'error' });
			} finally {
				setBusy(false);
			}
		},
		[busy, canvasRef, documentId, documentName, page, t, workspaceId]
	);
	return { busy, select };
}

interface FigureTargetsProps {
	readonly figures: readonly PageFigure[];
	readonly onSelect: (rect: PageRect, blockId: string) => void;
	/** The page viewport's transform, to place the figures. */
	readonly transform: readonly number[];
}

/** The figures of the page as clickable regions: marked on hover, selected for the chat on click. */
export function FigureTargets({ figures, onSelect, transform }: FigureTargetsProps) {
	const { t } = useTranslation();
	return figures.map(figure => {
		const rect = toViewportRect(figure.bbox, transform);
		return (
			<button
				aria-label={t('app.viewer.askAboutFigure')}
				className='absolute z-[2] cursor-pointer rounded-sm outline-none transition-colors hover:bg-blue-500/15 hover:ring-2 hover:ring-blue-500/60 focus-visible:ring-2 focus-visible:ring-blue-500'
				key={figure.blockId}
				onClick={() => onSelect(rect, figure.blockId)}
				style={{ height: rect.height, left: rect.left, top: rect.top, width: rect.width }}
				title={t('app.viewer.askAboutFigure')}
				type='button'
			/>
		);
	});
}

interface AreaSelectorProps {
	readonly onCancel: () => void;
	readonly onSelect: (rect: PageRect) => void;
}

/** Covers the page while selecting an area: dragging draws the rectangle; Esc cancels. */
export function AreaSelector({ onCancel, onSelect }: AreaSelectorProps) {
	const start = useRef<{ readonly x: number; readonly y: number } | null>(null);
	const [rect, setRect] = useState<PageRect | null>(null);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') onCancel();
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [onCancel]);

	const point = (event: PointerEvent<HTMLDivElement>) => {
		const box = event.currentTarget.getBoundingClientRect();
		return { x: Math.min(Math.max(event.clientX - box.left, 0), box.width), y: Math.min(Math.max(event.clientY - box.top, 0), box.height) };
	};

	return (
		<div
			className='absolute inset-0 z-[3] cursor-crosshair touch-none bg-black/5'
			onPointerDown={event => {
				event.currentTarget.setPointerCapture(event.pointerId);
				start.current = point(event);
				setRect(null);
			}}
			onPointerMove={event => {
				const from = start.current;
				if (!from) return;
				const to = point(event);
				setRect({ height: Math.abs(to.y - from.y), left: Math.min(from.x, to.x), top: Math.min(from.y, to.y), width: Math.abs(to.x - from.x) });
			}}
			onPointerUp={() => {
				start.current = null;
				if (rect && rect.width >= MIN_AREA_SIZE && rect.height >= MIN_AREA_SIZE) onSelect(rect);
				setRect(null);
			}}
		>
			{rect ? <div className='absolute rounded-sm border-2 border-blue-500 bg-blue-500/15' style={{ height: rect.height, left: rect.left, top: rect.top, width: rect.width }} /> : null}
		</div>
	);
}

/** Shown over the page while a selected image is cropped and uploaded. */
export function ImageSelectionBusy() {
	return (
		<div className='absolute inset-0 z-[4] flex items-center justify-center bg-background/40'>
			<Spinner />
		</div>
	);
}
