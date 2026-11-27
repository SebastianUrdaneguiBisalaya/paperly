import { ReportEditor } from '../../_components/report/report-editor';

/** The full-page editor of a report; the workspace layout already checked the access. */
export default async function ReportEditorPage({ params }: PageProps<'/[lang]/w/[workspaceId]/reports/[reportId]'>) {
	const { reportId, workspaceId } = await params;
	return <ReportEditor reportId={reportId} workspaceId={workspaceId} />;
}
