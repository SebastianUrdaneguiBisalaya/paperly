import { requireWorkspaceAccess } from '@paperly/auth';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { RememberWorkspace } from './_components/remember-workspace';

/**
 * Every page of a workspace: a workspace the user cannot access is a 404. The
 * workspace view (documents, chat, report panel) is the `(view)` layout; the
 * report editor is a page of its own.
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
			{children}
		</>
	);
}
