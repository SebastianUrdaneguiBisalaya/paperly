'use client';

import { cn } from '@paperly/ui/lib/utils';
import { useEffect, useRef } from 'react';
import { mountAsciiField } from './ascii-field';
import { measureLogo, opaqueBounds } from './ascii-mark';

const LOGO_SRC = '/paperly-logo.png';

interface AsciiLogoProps {
	/** Positions and sizes the field; it must be a positioned element. */
	readonly className?: string;
}

/** The Paperly icon drawn large with a grid of bracket characters over a grain of faint ones. Decorative. */
export function AsciiLogo({ className }: AsciiLogoProps) {
	const containerRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);

	// The canvas is an external system: the field draws it once the logo is decoded.
	useEffect(() => {
		const container = containerRef.current;
		const canvas = canvasRef.current;
		if (!container || !canvas) return;

		const logo = new Image();
		logo.src = LOGO_SRC;
		let unmount: (() => void) | null = null;
		let cancelled = false;

		logo.decode()
			.then(() => {
				if (cancelled) return;
				const bounds = opaqueBounds(logo);
				unmount = mountAsciiField({ container, canvas, measureMark: grid => measureLogo(grid, logo, bounds) });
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
		</div>
	);
}
