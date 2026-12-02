'use client';

import { cn } from '@paperly/ui/lib/utils';
import { useEffect, useRef } from 'react';
import { loadFont } from '@/lib/load-font';
import { mountAsciiField } from './ascii-field';
import { measureMark, opaqueBounds } from './ascii-mark';

const LOGO_SRC = '/paperly-logo.png';
const WORD = 'paperly';

interface AsciiLogoProps {
	/** Positions and sizes the field; it must be a positioned element. */
	readonly className?: string;
}

/** The Paperly icon with the word under it, drawn with bracket characters over a grain of faint ones. Decorative. */
export function AsciiLogo({ className }: AsciiLogoProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const fontRef = useRef<HTMLSpanElement>(null);

	// The canvas is an external system: the field draws it once the logo and the heading font are in.
	useEffect(() => {
		const container = containerRef.current;
		const canvas = canvasRef.current;
		const fontElement = fontRef.current;
		if (!container || !canvas || !fontElement) return;

		// Read the family next/font generated, so the word uses the project's heading font.
		const font = getComputedStyle(fontElement).fontFamily;
		const logo = new Image();
		logo.src = LOGO_SRC;
		let unmount: (() => void) | null = null;
		let cancelled = false;

		Promise.all([logo.decode(), loadFont(document.fonts, `600 100px ${font}`)])
			.then(() => {
				if (cancelled) return;
				const bounds = opaqueBounds(logo);
				unmount = mountAsciiField({ container, canvas, measureMark: grid => measureMark(grid, { logo, bounds, word: WORD, font }) });
			})
			.catch(error => console.error('Could not draw the ASCII logo', error));

		return () => {
			cancelled = true;
			unmount?.();
		};
	}, []);

	return (
		<div ref={containerRef} aria-hidden className={cn('pointer-events-none overflow-hidden', className)}>
			<canvas ref={canvasRef} className='absolute inset-0 size-full font-mono' />
			{/* Only read for its computed font family. */}
			<span ref={fontRef} className='sr-only font-heading'>
				{WORD}
			</span>
		</div>
	);
}
