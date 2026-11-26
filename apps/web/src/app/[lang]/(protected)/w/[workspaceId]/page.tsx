import { DocumentsPanel } from './_components/documents-panel';

/** The workspace view: for now its documents panel (uploads and the empty state); the viewer, chat and report panels come with their issues. */
export default async function WorkspacePage({ params }: PageProps<'/[lang]/w/[workspaceId]'>) {
	const { workspaceId } = await params;
	return <DocumentsPanel workspaceId={workspaceId} />;
}
