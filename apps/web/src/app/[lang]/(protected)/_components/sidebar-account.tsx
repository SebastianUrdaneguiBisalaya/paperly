import { meQuery } from '@paperly/client';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerQueryClient } from '@/lib/query-client';
import { getMe, getSession } from '@/lib/session';
import { CreditsMeter } from './credits-meter';
import { UserMenu } from './user-menu';

/** The footer of the sidebar: the credits of the period, prefetched for the first paint, and the user menu. */
export async function SidebarAccount() {
	const session = await getSession();
	if (!session.ok) return null;

	const { email, image, name } = session.data.user;
	const me = await getMe();
	const queryClient = getServerQueryClient();
	if (me) queryClient.setQueryData(meQuery().queryKey, me);

	return (
		<>
			<HydrationBoundary state={dehydrate(queryClient)}>
				<CreditsMeter initialCredits={me?.credits ?? null} />
			</HydrationBoundary>
			<UserMenu user={{ email, image: image ?? null, name }} />
		</>
	);
}
