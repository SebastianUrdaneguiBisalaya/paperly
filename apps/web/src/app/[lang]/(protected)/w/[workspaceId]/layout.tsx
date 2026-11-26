import { requireWorkspaceAccess } from '@paperly/auth';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { RememberWorkspace } from './_components/remember-workspace';
import { WorkspaceView } from './_components/workspace-view';

/**
 * Every page of a workspace: a workspace the user cannot access is a 404. The
 * workspace view lives here, so moving between its conversations keeps the
 * open documents and the chat mounted.
 */
export default async function WorkspaceLayout({ children, params }: LayoutProps<'/[lang]/w/[workspaceId]'>) {
	const { workspaceId } = await params;
	const session = await getSession();
	if (!session.ok) redirect('/auth/sign-in');

	const access = await requireWorkspaceAccess(session.data.user.id, workspaceId, 'workspace:read');
	if (!access.ok) {
		if (access.error.code === 'not_found') notFound();
		throw access.error;
	}

	return (
		<>
			<RememberWorkspace workspaceId={workspaceId} />
			<WorkspaceView workspaceId={workspaceId} />
			{children}
		</>
	);
}
