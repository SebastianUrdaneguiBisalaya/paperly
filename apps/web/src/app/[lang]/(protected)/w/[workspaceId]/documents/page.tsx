import { Suspense } from 'react';
import { DocumentsTable } from '../_components/documents-table';

/** Every document of the workspace in a table; the workspace layout already checked the access. */
export default function DocumentsPage({ params }: PageProps<'/[lang]/w/[workspaceId]/documents'>) {
	return (
		// The workspace id is URL data, so with Cache Components it is read inside <Suspense>.
		<Suspense>
			<DocumentsTableOf params={params} />
		</Suspense>
	);
}

async function DocumentsTableOf({ params }: { readonly params: Promise<{ readonly workspaceId: string }> }) {
	const { workspaceId } = await params;
	return <DocumentsTable workspaceId={workspaceId} />;
}
