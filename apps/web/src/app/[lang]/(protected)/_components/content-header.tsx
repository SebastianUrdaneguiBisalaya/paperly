'use client';

import { SidebarTrigger } from '@paperly/ui/components/sidebar';
import { useSelectedLayoutSegments } from 'next/navigation';

/**
 * The row above the page with the sidebar trigger. The workspace view places
 * its own trigger inside the documents panel, so its resizable panels (and the
 * line between them) go from the top of the screen to the bottom.
 */
export function ContentHeader() {
	const segments = useSelectedLayoutSegments();
	if (segments.includes('(view)')) return null;
	return (
		<header className='flex h-10 shrink-0 items-center px-2'>
			<SidebarTrigger />
		</header>
	);
}
