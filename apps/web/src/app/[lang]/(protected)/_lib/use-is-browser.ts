'use client';

import { useSyncExternalStore } from 'react';

/** Never changes: being in the browser is fixed for the page. */
const subscribeNever = () => () => undefined;

/**
 * `false` on the server and while hydrating, `true` once in the browser.
 *
 * Use it for what only the browser knows (the platform, `localStorage`) and
 * for query data that is not prefetched on the server: the browser's query
 * client is shared, so another component may have filled the query before
 * this one hydrates, and its first render would not match the server HTML.
 */
export function useIsBrowser(): boolean {
	return useSyncExternalStore(
		subscribeNever,
		() => true,
		() => false
	);
}
