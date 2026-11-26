/**
 * The TanStack Query client of the app, following the Next.js guide: a new
 * client per server render, one client in the browser.
 *
 * @module
 */

import { isServer, QueryClient } from '@tanstack/react-query';

/** A new query client. Data stays fresh for a minute, so hydrated queries are not fetched again at once. */
export function makeQueryClient(): QueryClient {
	return new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
}

let browserQueryClient: QueryClient | undefined;

/**
 * The query client of the current environment: a new one on the server, so no
 * data is shared between requests, and the same one in the browser, so a
 * suspended render does not lose the cache.
 */
export function getQueryClient(): QueryClient {
	if (isServer) return makeQueryClient();
	browserQueryClient ??= makeQueryClient();
	return browserQueryClient;
}
