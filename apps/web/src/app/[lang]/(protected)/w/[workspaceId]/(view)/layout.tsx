import { WorkspaceView } from '../_components/workspace-view';

/**
 * The workspace view of the new chat and of every conversation. It lives in
 * this layout, so moving between conversations keeps the open documents, the
 * chat and the report panel mounted.
 */
export default async function WorkspaceViewLayout({ children, params }: LayoutProps<'/[lang]/w/[workspaceId]'>) {
	const { workspaceId } = await params;
	return (
		<>
			<WorkspaceView workspaceId={workspaceId} />
			{children}
		</>
	);
}
