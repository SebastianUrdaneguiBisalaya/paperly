'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

/** Builds links inside the workspace that keep the open documents (`?docs=`, `?doc=`, ...) in the URL. */
export function useWorkspaceHref(): (path: string) => string {
	const searchParams = useSearchParams();
	return useCallback(
		(path: string) => {
			const search = searchParams.toString();
			return search ? `${path}?${search}` : path;
		},
		[searchParams]
	);
}
