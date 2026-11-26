'use client';

import { getQueryClient } from '@paperly/client';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/** The query client of the app: a new one per server render, one in the browser. */
export function QueryProvider({ children }: { readonly children: ReactNode }) {
	const queryClient = getQueryClient();
	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
