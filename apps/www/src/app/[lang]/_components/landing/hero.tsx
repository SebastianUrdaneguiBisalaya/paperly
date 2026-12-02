'use client';

import { useTranslation } from '@paperly/i18n/react';
import { cn } from '@paperly/ui/lib/utils';
import { gsap } from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { AppMockup, MOCKUP_HEIGHT, MOCKUP_WIDTH, type MockupView } from './app-mockup';

// Below this scale the mockup would be unreadable; narrower screens show its right part (document and chat).
const MIN_SCALE = 0.42;
// The sidebar's width in the mockup: on narrow screens it is the part left out first.
const SIDEBAR_WIDTH = 256;
const VIEWS: readonly MockupView[] = ['chat', 'report'];

/** One step of the grey scale per title line, continuing from the line above. */
const TITLE_SHADES = ['from-white to-neutral-200', 'from-neutral-200 to-neutral-400', 'from-neutral-400 to-neutral-500'] as const;

interface Fit {
	readonly scale: number;
	readonly x: number;
}

/**
 * Plays what a view shows when it appears: the chat's messages, the cited block highlighted and the selection with
 * its button; or the report's blocks and the AI change waiting to be kept.
 */
function playView(root: HTMLElement, view: MockupView, delay: number): gsap.core.Timeline {
	const scope = `[data-view="${view}"]`;
	const timeline = gsap.timeline({ delay, defaults: { ease: 'power3.out' } });
	const all = (name: string) => root.querySelectorAll(`${scope} [data-m="${name}"]`);
	if (view === 'chat') {
		return timeline
			.from(all('entry'), { autoAlpha: 0, y: 10, duration: 0.5, stagger: 0.12 })
			.from(all('highlight'), { scaleX: 0, duration: 0.7, ease: 'power2.inOut' }, 0.5)
			.from(all('selection'), { backgroundColor: 'rgb(179 212 252 / 0)', duration: 0.5 }, 0.9)
			.from(all('ask'), { autoAlpha: 0, y: -4, scale: 0.94, duration: 0.4 }, 1.2);
	}
	const active = all('slash-active');
	return (
		timeline
			.from(all('report-block'), { autoAlpha: 0, y: 8, duration: 0.5, stagger: 0.08 })
			.from(all('ai-block'), { backgroundColor: 'transparent', duration: 0.6 }, 0.5)
			.from(all('ai-popover'), { autoAlpha: 0, y: -6, duration: 0.4 }, 0.8)
			// The change is kept: the popover closes and the paragraph loses its mark.
			.to(all('ai-keep'), { scale: 0.94, duration: 0.1, yoyo: true, repeat: 1 }, 2.4)
			.to(all('ai-popover'), { autoAlpha: 0, y: -4, duration: 0.25 }, 2.65)
			.to(all('ai-block'), { backgroundColor: 'transparent', duration: 0.4 }, 2.65)
			// A new block: "/" opens the slash menu, and the arrow keys move down to a heading.
			.to(all('slash-line'), { opacity: 1, duration: 0.2 }, 3.1)
			.to(all('slash-menu'), { opacity: 1, y: 0, duration: 0.3 }, 3.4)
			.to(active[0] ?? [], { opacity: 0, duration: 0.1 }, 4.3)
			.to(active[1] ?? [], { opacity: 1, duration: 0.1 }, 4.3)
			.to(active[1] ?? [], { opacity: 0, duration: 0.1 }, 4.9)
			.to(active[2] ?? [], { opacity: 1, duration: 0.1 }, 4.9)
	);
}

/** Scales the fixed-size mockups to the width they have; on narrow screens they keep a readable size and crop. */
function ScaledMockup({ view, panelId, tabId }: { readonly view: MockupView; readonly panelId: string; readonly tabId: string }) {
	const { t } = useTranslation();
	const ref = useRef<HTMLDivElement>(null);
	const [fit, setFit] = useState<Fit | null>(null);

	// The width is an external measurement: observe it and scale to it.
	useEffect(() => {
		const element = ref.current;
		if (!element) return;
		const observer = new ResizeObserver(([entry]) => {
			const width = entry?.contentRect.width ?? 0;
			if (width === 0) return;
			const scale = Math.max(width / MOCKUP_WIDTH, MIN_SCALE);
			const overflow = MOCKUP_WIDTH * scale - width;
			setFit({ scale, x: overflow > 0 ? -Math.min(overflow, SIDEBAR_WIDTH * scale) : 0 });
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	return (
		<div
			aria-labelledby={tabId}
			className='relative overflow-hidden'
			id={panelId}
			ref={ref}
			role='tabpanel'
			style={{ height: fit ? MOCKUP_HEIGHT * fit.scale : undefined, aspectRatio: fit ? undefined : `${MOCKUP_WIDTH} / ${MOCKUP_HEIGHT}` }}
		>
			<p className='sr-only'>{t(view === 'chat' ? 'landing.hero.mockupLabel' : 'landing.tabs.report.body')}</p>
			{/* Both views stay mounted, one over the other, so switching is a crossfade. */}
			{VIEWS.map(option => (
				<div
					aria-hidden
					className={cn(
						'absolute top-0 left-0 origin-top-left transition-opacity duration-500 motion-reduce:transition-none',
						!fit && 'invisible',
						option !== view && 'pointer-events-none opacity-0'
					)}
					data-view={option}
					inert
					key={option}
					style={fit ? { transform: `translateX(${fit.x}px) scale(${fit.scale})` } : undefined}
				>
					<AppMockup view={option} />
				</div>
			))}
		</div>
	);
}

/**
 * The whole landing page: a short headline, two tabs, and under them the real app in a Mac window, so a first look
 * explains what Paperly does. The tabs advance on their own (not with reduced motion) or on click. One entrance plays on load.
 */
export function Hero() {
	const { t } = useTranslation();
	const title = [t('landing.hero.line1'), t('landing.hero.line2'), t('landing.hero.line3')];
	const rootRef = useRef<HTMLElement>(null);
	const [view, setView] = useState<MockupView>('chat');
	const shown = useRef<MockupView>('chat');

	useEffect(() => {
		const root = rootRef.current;
		if (!root) return;
		const media = gsap.matchMedia(root);
		media.add('(prefers-reduced-motion: no-preference)', () => {
			gsap.timeline({ defaults: { ease: 'power3.out' } })
				.from('[data-h="line"]', { yPercent: 105, duration: 0.9, stagger: 0.1 })
				.from('[data-h="tabs"]', { autoAlpha: 0, y: 12, duration: 0.7 }, 0.35)
				.from('[data-h="stage"]', { autoAlpha: 0, y: 80, duration: 1.2, ease: 'expo.out' }, 0.45)
				.from('[data-h="glow"]', { autoAlpha: 0, duration: 1.6, ease: 'power2.out' }, 0.6);
			playView(root, 'chat', 1.1);
		});
		return () => media.revert();
	}, []);

	// A view that appears after the first one plays its own entrance.
	useEffect(() => {
		const root = rootRef.current;
		if (!root || shown.current === view) return;
		shown.current = view;
		const media = gsap.matchMedia(root);
		media.add('(prefers-reduced-motion: no-preference)', () => {
			playView(root, view, 0.15);
		});
		return () => media.revert();
	}, [view]);

	const next = () => setView(current => VIEWS[(VIEWS.indexOf(current) + 1) % VIEWS.length] ?? 'chat');
	const tabs = [
		{ view: 'chat', title: t('landing.tabs.chat.title'), body: t('landing.tabs.chat.body') },
		{ view: 'report', title: t('landing.tabs.report.title'), body: t('landing.tabs.report.body') },
	] as const;

	return (
		<section aria-labelledby='hero-title' className='relative isolate overflow-hidden pb-10 sm:pb-14' ref={rootRef}>
			{/* The mist: from the top of the page, behind the header and the title, down into the window. */}
			<div
				aria-hidden
				className='landing-mist pointer-events-none absolute inset-x-[-15%] top-[-12%] -z-10 h-[95%] after:hidden [mask-image:radial-gradient(65%_70%_at_50%_38%,#000_35%,transparent_90%)]'
				data-h='glow'
			/>
			<div className='mx-auto w-full max-w-[75rem] px-5 pt-[6.5rem] sm:px-8 sm:pt-[7.5rem]'>
				<h1 className='font-heading font-semibold text-[clamp(1.9rem,3.8vw,3.1rem)] leading-[1.08] tracking-[-0.035em]' id='hero-title'>
					{title.map((line, index) => (
						<span className='block overflow-hidden pb-[0.06em]' key={line}>
							{/* Each line clips its own gradient, so the entrance's transform cannot hide it: white to grey, line by line. */}
							<span className={`block w-fit bg-linear-to-b bg-clip-text text-transparent ${TITLE_SHADES[index] ?? ''}`} data-h='line'>
								{line}
							</span>
						</span>
					))}
				</h1>
				<p className='mt-4 max-w-xl text-sm text-white/60 sm:text-base'>{t('landing.hero.selfHosted')}</p>
			</div>

			<div className='relative mx-auto mt-10 w-full max-w-[75rem] px-5 sm:mt-12 sm:px-8'>
				{/* Tabs: the active one fills its bar, then the next one takes over. */}
				<div aria-label={t('landing.tabs.label')} className='grid grid-cols-2 border-white/10 border-y' data-h='tabs' role='tablist'>
					{tabs.map((tab, index) => {
						const active = tab.view === view;
						return (
							<button
								aria-controls='landing-mockup'
								aria-selected={active}
								className={cn(
									'relative px-1 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-white/60 sm:px-5 sm:py-5',
									index > 0 && 'border-white/10 border-l ps-4 sm:ps-5'
								)}
								id={`landing-tab-${tab.view}`}
								key={tab.view}
								onClick={() => setView(tab.view)}
								role='tab'
								type='button'
							>
								<span className={cn('block font-medium text-sm transition-colors sm:text-base', active ? 'text-white' : 'text-white/45')}>{tab.title}</span>
								<span className={cn('mt-1 hidden text-sm transition-colors sm:block', active ? 'text-white/60' : 'text-white/30')}>{tab.body}</span>
								{active ? (
									<span aria-hidden className='absolute inset-x-0 -bottom-px h-px bg-white/10'>
										<span className='block h-full origin-left animate-[landing-progress_8s_linear_forwards] bg-white motion-reduce:animate-none' key={view} onAnimationEnd={next} />
									</span>
								) : null}
							</button>
						);
					})}
				</div>
			</div>

			<div className='relative mx-auto mt-6 w-full max-w-[75rem] px-5 sm:mt-8 sm:px-8' data-h='stage'>
				<div className='overflow-hidden rounded-xl border border-white/15 bg-background shadow-[0_50px_140px_-40px_rgb(0_0_0/0.9)]'>
					{/* The macOS title bar: close, minimize and zoom. */}
					<div aria-hidden className='relative flex h-9 items-center border-white/10 border-b bg-sidebar px-3.5'>
						<div className='flex gap-2'>
							<span className='size-3 rounded-full bg-[#ff5f57]' />
							<span className='size-3 rounded-full bg-[#febc2e]' />
							<span className='size-3 rounded-full bg-[#28c840]' />
						</div>
						<span className='absolute inset-x-0 text-center text-muted-foreground text-xs'>{t('landing.hero.windowTitle')}</span>
					</div>
					<ScaledMockup panelId='landing-mockup' tabId={`landing-tab-${view}`} view={view} />
				</div>
			</div>
		</section>
	);
}
