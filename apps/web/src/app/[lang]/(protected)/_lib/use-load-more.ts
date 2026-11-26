'use client';

import { type RefCallback, useCallback, useEffect, useRef } from 'react';

/**
 * Calls `loadMore` when the returned sentinel scrolls into view, for lists
 * loaded with `useInfiniteQuery`. Put the sentinel after the last item.
 *
 * @param loadMore - Fetches the next page.
 * @param enabled - Whether there is a next page and none is being fetched.
 */
export function useLoadMore(loadMore: () => void, enabled: boolean): RefCallback<HTMLElement> {
	const observer = useRef<IntersectionObserver | null>(null);
	const latest = useRef({ enabled, loadMore });

	useEffect(() => {
		latest.current = { enabled, loadMore };
	}, [enabled, loadMore]);

	return useCallback((element: HTMLElement | null) => {
		observer.current?.disconnect();
		if (!element) return;
		observer.current = new IntersectionObserver(entries => {
			if (entries.some(entry => entry.isIntersecting) && latest.current.enabled) latest.current.loadMore();
		});
		observer.current.observe(element);
	}, []);
}
