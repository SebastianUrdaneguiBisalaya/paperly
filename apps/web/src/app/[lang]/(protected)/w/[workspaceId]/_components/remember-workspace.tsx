'use client';

import { useEffect } from 'react';
import { serializeLastWorkspaceCookie } from '@/lib/last-workspace';

/** Remembers the open workspace, so `/home` opens it next time. */
export function RememberWorkspace({ workspaceId }: { readonly workspaceId: string }) {
	useEffect(() => {
		document.cookie = serializeLastWorkspaceCookie(workspaceId);
	}, [workspaceId]);
	return null;
}
