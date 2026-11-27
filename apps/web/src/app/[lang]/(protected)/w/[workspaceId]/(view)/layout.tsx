import { type ReactNode, Suspense } from 'react';
import { WorkspaceView } from '../_components/workspace-view';

/**
 * The workspace view of the new chat and of every conversation. It lives in
 * this layout, so moving between conversations keeps the open documents, the
 * chat and the report panel mounted.
 */
export default function WorkspaceViewLayout({ children, params }: LayoutProps<'/[lang]/w/[workspaceId]'>) {
	return (
		<>
			{/* The workspace id is URL data, so with Cache Components it is read inside <Suspense>. */}
			<Suspense>
				<WorkspaceViewOf params={params} />
			</Suspense>
			{children}
		</>
	);
}

async function WorkspaceViewOf({ params }: { readonly params: Promise<{ readonly workspaceId: string }> }): Promise<ReactNode> {
	const { workspaceId } = await params;
	return <WorkspaceView workspaceId={workspaceId} />;
}
