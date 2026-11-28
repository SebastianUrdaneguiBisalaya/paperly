import { meQuery } from '@paperly/client';
import { Separator } from '@paperly/ui/components/separator';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerQueryClient } from '@/lib/query-client';
import { getMe, getSession } from '@/lib/session';
import { SidebarToggle } from './sidebar-toggle';
import { UsageMeters } from './usage-meters';
import { UserMenu } from './user-menu';

/**
 * The footer of the sidebar: the plan usage, the toggle (only when collapsed), a separator and the user menu, with
 * the account prefetched for the first paint.
 */
export async function SidebarAccount() {
	const session = await getSession();
	if (!session.ok) return null;

	const { email, image, name } = session.data.user;
	const me = await getMe();
	const queryClient = getServerQueryClient();
	if (me) queryClient.setQueryData(meQuery().queryKey, me);

	return (
		<HydrationBoundary state={dehydrate(queryClient)}>
			<UsageMeters initialCredits={me?.credits ?? null} />
			{/* Collapsed, the toggle leaves the header and sits above the user menu. */}
			<SidebarToggle className='hidden group-data-[collapsible=icon]:inline-flex' />
			<Separator className='bg-sidebar-border' />
			<UserMenu user={{ email, image: image ?? null, name }} />
		</HydrationBoundary>
	);
}
