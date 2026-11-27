import { Suspense } from 'react';
import { ReportEditor } from '../../_components/report/report-editor';

/** The full-page editor of a report; the workspace layout already checked the access. */
export default function ReportEditorPage({ params }: PageProps<'/[lang]/w/[workspaceId]/reports/[reportId]'>) {
	return (
		// The ids are URL data, so with Cache Components they are read inside <Suspense>.
		<Suspense>
			<ReportEditorOf params={params} />
		</Suspense>
	);
}

async function ReportEditorOf({ params }: { readonly params: Promise<{ readonly reportId: string; readonly workspaceId: string }> }) {
	const { reportId, workspaceId } = await params;
	return <ReportEditor reportId={reportId} workspaceId={workspaceId} />;
}
