import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarRail } from '@paperly/ui/components/sidebar';
import { Skeleton } from '@paperly/ui/components/skeleton';
import Image from 'next/image';
import { Suspense } from 'react';
import { CommandSearch } from './command-search';
import { SidebarAccount } from './sidebar-account';
import { SidebarChats } from './sidebar-chats';
import { SidebarDocuments } from './sidebar-documents';
import { SidebarReports } from './sidebar-reports';
import { SidebarToggle } from './sidebar-toggle';
import { SidebarWorkspaces } from './sidebar-workspaces';

/**
 * The app sidebar: the Paperly brand with the toggle, the workspace switcher and the search (⌘K) go in the header,
 * the documents link and the chats and reports groups in the content (each filled by its feature), and the usage, a separator
 * and the user menu in the footer. Collapses to icons (⌘B); collapsed, the toggle sits in the footer.
 */
export function AppSidebar() {
	return (
		<Sidebar collapsible='icon' data-tour='sidebar'>
			<SidebarHeader>
				<Brand />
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

/**
 * The Paperly logo and name, with the sidebar toggle at the other end. The icon is black, so it is inverted in the
 * dark theme; the name and the toggle hide when the sidebar collapses (the toggle moves to the footer).
 */
function Brand() {
	return (
		<div className='flex h-10 items-center justify-between gap-2 ps-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0'>
			<div className='flex min-w-0 items-center gap-2'>
				<Image alt='' className='shrink-0 dark:invert' height={24} priority src='/paperly-logo.png' width={24} />
				<span className='font-heading font-semibold text-base tracking-tight group-data-[collapsible=icon]:hidden'>Paperly</span>
			</div>
			<SidebarToggle className='group-data-[collapsible=icon]:hidden' />
		</div>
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
