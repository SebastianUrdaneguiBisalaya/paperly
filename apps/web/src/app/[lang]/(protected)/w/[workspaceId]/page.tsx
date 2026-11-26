import { WorkspaceView } from './_components/workspace-view';

/** The workspace view: documents and their viewer; the chat and report panels come with their issues. */
export default async function WorkspacePage({ params }: PageProps<'/[lang]/w/[workspaceId]'>) {
	const { workspaceId } = await params;
	return <WorkspaceView workspaceId={workspaceId} />;
}
