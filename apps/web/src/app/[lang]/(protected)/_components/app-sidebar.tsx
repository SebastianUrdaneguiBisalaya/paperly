import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from '@paperly/ui/components/sidebar';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Suspense } from 'react';
import { CommandSearch } from './command-search';
import { SidebarAccount } from './sidebar-account';
import { SidebarChats } from './sidebar-chats';
import { SidebarDocuments } from './sidebar-documents';
import { SidebarReports } from './sidebar-reports';
import { SidebarWorkspaces } from './sidebar-workspaces';

/**
 * The app sidebar: the workspace switcher and the search (⌘K) go in the header, the documents,
 * chats and reports groups in the content (each filled by its feature), and
 * the credits and the user menu in the footer. Collapses to icons (⌘B).
 */
export function AppSidebar() {
	return (
		<Sidebar collapsible='icon'>
			<SidebarHeader>
				<Suspense fallback={<WorkspaceSkeleton />}>
					<SidebarWorkspaces />
				</Suspense>
				{/* It reads the workspace from the URL, so it renders inside Suspense. */}
				<Suspense>
					<CommandSearch />
				</Suspense>
			</SidebarHeader>
			<SidebarContent>
				{/* They read the URL (workspace, open document, chat, report), so they render inside Suspense. */}
				<Suspense>
					<SidebarDocuments />
					<SidebarChats />
					<SidebarReports />
				</Suspense>
			</SidebarContent>
			<SidebarFooter>
				{/* The account reads the session, so it streams in. */}
				<Suspense fallback={<AccountSkeleton />}>
					<SidebarAccount />
				</Suspense>
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}

/** The shape of the workspace switcher. */
function WorkspaceSkeleton() {
	return (
		<div className='flex h-12 items-center gap-2 p-2'>
			<Skeleton className='size-8 shrink-0 rounded-lg' />
			<Skeleton className='h-3 w-1/2 group-data-[collapsible=icon]:hidden' />
		</div>
	);
}

/** Avatar and two lines, the shape of the user menu. Fixed widths, so the static shell can be prerendered. */
function AccountSkeleton() {
	return (
		<div className='flex h-12 items-center gap-2 p-2'>
			<Skeleton className='size-8 shrink-0 rounded-lg' />
			<div className='flex flex-1 flex-col gap-1.5 group-data-[collapsible=icon]:hidden'>
				<Skeleton className='h-3 w-2/3' />
				<Skeleton className='h-3 w-full' />
			</div>
		</div>
	);
}
