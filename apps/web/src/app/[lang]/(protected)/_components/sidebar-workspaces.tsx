import { meQuery, workspacesQuery } from '@paperly/client';
import { listWorkspaces } from '@paperly/workspaces';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { getServerQueryClient } from '@/lib/query-client';
import { getMe, getSession } from '@/lib/session';
import { WorkspaceSwitcher } from './workspace-switcher';

/** The sidebar header: prefetches the workspaces and the plan for the first paint of the switcher. */
export async function SidebarWorkspaces() {
	const session = await getSession();
	if (!session.ok) return null;

	const [workspaces, me] = await Promise.all([listWorkspaces(session.data.user.id), getMe()]);
	const queryClient = getServerQueryClient();
	if (workspaces.ok) queryClient.setQueryData(workspacesQuery().queryKey, workspaces.data);
	if (me) queryClient.setQueryData(meQuery().queryKey, me);

	return (
		<HydrationBoundary state={dehydrate(queryClient)}>
			<WorkspaceSwitcher initialMe={me} initialWorkspaces={workspaces.ok ? workspaces.data : null} />
		</HydrationBoundary>
	);
}
