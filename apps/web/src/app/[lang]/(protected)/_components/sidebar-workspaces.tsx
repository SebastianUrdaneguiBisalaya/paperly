import { listWorkspaces } from '@paperly/workspaces';
import { getBilling, getSession } from '@/lib/session';
import { WorkspaceSwitcher } from './workspace-switcher';

/** The sidebar header: the user's workspaces and whether the plan allows another one. */
export async function SidebarWorkspaces() {
	const session = await getSession();
	if (!session.ok) return null;

	const userId = session.data.user.id;
	const [workspaces, billing] = await Promise.all([listWorkspaces(userId), getBilling(userId)]);
	if (!workspaces.ok) return null;

	// The plan counts the workspaces the user owns (`checkQuota`).
	const owned = workspaces.data.filter(workspace => workspace.role === 'owner').length;
	const maxWorkspaces = billing.ok ? billing.data.plan.maxWorkspaces : null;

	return <WorkspaceSwitcher canCreate={maxWorkspaces === null || owned < maxWorkspaces} maxWorkspaces={maxWorkspaces} workspaces={workspaces.data.map(({ id, name }) => ({ id, name }))} />;
}
