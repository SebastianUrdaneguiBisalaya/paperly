import { Suspense } from 'react';
import { DocumentsGallery } from '../_components/documents-gallery';

/** Every document of the workspace in a gallery; the workspace layout already checked the access. */
export default function DocumentsPage({ params }: PageProps<'/[lang]/w/[workspaceId]/documents'>) {
	return (
		// The workspace id is URL data, so with Cache Components it is read inside <Suspense>.
		<Suspense>
			<DocumentsGalleryOf params={params} />
		</Suspense>
	);
}

async function DocumentsGalleryOf({ params }: { readonly params: Promise<{ readonly workspaceId: string }> }) {
	const { workspaceId } = await params;
	return <DocumentsGallery workspaceId={workspaceId} />;
}
