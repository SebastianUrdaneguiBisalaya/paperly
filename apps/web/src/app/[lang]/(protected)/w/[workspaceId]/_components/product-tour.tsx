'use client';

import 'driver.js/dist/driver.css';
import { useCompleteTour } from '@paperly/client';
import type { Translator } from '@paperly/i18n';
import { useTranslation } from '@paperly/i18n/react';
import { useHotkeys } from '@usehotkeys/react';
import { type Driver, type DriveStep, driver } from 'driver.js';
import { useEffect, useRef } from 'react';

/** The steps of the tour, in order; a step without `target` shows centered. Its texts are `app.tour.<key>`. */
const STEPS = [
	{ key: 'welcome' },
	{ key: 'sidebar', side: 'right', target: 'sidebar' },
	{ key: 'documents', side: 'right', target: 'documents' },
	{ key: 'chat', side: 'left', target: 'chat' },
	{ key: 'reports', side: 'right', target: 'reports' },
] as const satisfies readonly { readonly key: string; readonly side?: 'left' | 'right'; readonly target?: string }[];

/** The workspace view renders in the browser once the user is loaded; the tour starts when its chat is on screen. */
const READY_TARGET = 'chat';

/** Gives up waiting for the workspace view after this long, e.g. if it failed to load. */
const READY_TIMEOUT_MS = 10_000;

function selectorOf(target: string): string {
	return `[data-tour="${target}"]`;
}

/** Whether the element of `target` is rendered and visible: the mobile view has no sidebar nor documents panel, and the collapsed sidebar no reports group. */
function isVisible(target: string): boolean {
	const element = document.querySelector(selectorOf(target));
	return element !== null && element.getClientRects().length > 0;
}

/** The steps whose element is on screen, with their texts and progress. */
function buildSteps(t: Translator): DriveStep[] {
	const visible = STEPS.filter(step => !('target' in step) || isVisible(step.target));
	return visible.map((step, index) => ({
		element: 'target' in step ? selectorOf(step.target) : undefined,
		popover: {
			align: 'start',
			description: t(`app.tour.${step.key}.description`),
			progressText: t('app.tour.progress', { current: index + 1, total: visible.length }),
			side: 'side' in step ? step.side : undefined,
			title: t(`app.tour.${step.key}.title`),
		},
	}));
}

/**
 * The product tour, on the first visit to a workspace: the sidebar, the
 * documents panel (upload), the chat with citations and the reports. Only the
 * steps on screen are shown (the mobile view shows the chat alone). Finishing
 * or skipping it (✕, the overlay or `Esc`) marks it as seen, so it does not
 * show again; leaving the page mid-tour does not. Rendered only while it has
 * not been seen.
 */
export function ProductTour() {
	const { t } = useTranslation();
	const { mutate: completeTour } = useCompleteTour();
	const tourRef = useRef<Driver | null>(null);
	// Once seen, it does not start again while mounted (e.g. when the language changes).
	const seenRef = useRef(false);

	useEffect(() => {
		// Set when the page unmounts the tour, so destroying it then does not mark it as seen.
		let unmounting = false;
		let started = false;

		const start = () => {
			if (started || seenRef.current || !isVisible(READY_TARGET)) return;
			started = true;
			observer.disconnect();
			const tour = driver({
				allowKeyboardControl: false,
				closeBtnLabel: t('app.tour.skip'),
				doneBtnText: t('app.tour.done'),
				nextBtnText: t('app.tour.next'),
				onDestroyed: () => {
					tourRef.current = null;
					if (unmounting) return;
					seenRef.current = true;
					completeTour();
				},
				overlayColor: 'black',
				overlayOpacity: 0.5,
				popoverClass: 'paperly-tour',
				prevBtnText: t('app.tour.back'),
				showProgress: true,
				stagePadding: 4,
				stageRadius: 10,
				steps: buildSteps(t),
			});
			tourRef.current = tour;
			tour.drive();
		};

		const observer = new MutationObserver(start);
		observer.observe(document.body, { childList: true, subtree: true });
		const timeout = window.setTimeout(() => observer.disconnect(), READY_TIMEOUT_MS);
		start();

		return () => {
			unmounting = true;
			observer.disconnect();
			window.clearTimeout(timeout);
			tourRef.current?.destroy();
		};
	}, [completeTour, t]);

	const isActive = () => tourRef.current?.isActive() ?? false;
	useHotkeys('escape', () => tourRef.current?.destroy(), { enabled: isActive, ignoreInputs: false, preventDefault: true });
	useHotkeys('arrowright', () => tourRef.current?.moveNext(), { enabled: isActive, ignoreInputs: false, preventDefault: true });
	useHotkeys('arrowleft', () => tourRef.current?.movePrevious(), { enabled: isActive, ignoreInputs: false, preventDefault: true });

	return null;
}
