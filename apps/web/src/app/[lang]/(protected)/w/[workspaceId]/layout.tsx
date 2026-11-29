import { requireWorkspaceAccess } from '@paperly/auth';
import { getTour } from '@paperly/profiles';
import { notFound, redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { getSession } from '@/lib/session';
import { ProductTour } from './_components/product-tour';
import { RememberWorkspace } from './_components/remember-workspace';
import { ReportRunToasts } from './_components/report-run-toasts';

/**
 * Every page of a workspace: a workspace the user cannot access is a 404.
 * Report runs started here toast when they end, on any page of the workspace,
 * and the product tour shows on the first visit until it is finished or skipped. The
 * workspace view (documents, chat, report panel) is the `(view)` layout; the
 * report editor is a page of its own. The access check reads the request, so
 * with Cache Components it renders inside `<Suspense>` and navigations stay instant.
 */
export default function WorkspaceLayout({ children, params }: LayoutProps<'/[lang]/w/[workspaceId]'>) {
	return (
		<Suspense>
			<WorkspaceGate params={params}>{children}</WorkspaceGate>
		</Suspense>
	);
}

interface WorkspaceGateProps {
	readonly children: ReactNode;
	readonly params: Promise<{ readonly workspaceId: string }>;
}

async function WorkspaceGate({ children, params }: WorkspaceGateProps) {
	const { workspaceId } = await params;
	const session = await getSession();
	if (!session.ok) redirect('/auth/sign-in');

	const [access, tour] = await Promise.all([requireWorkspaceAccess(session.data.user.id, workspaceId, 'workspace:read'), getTour(session.data.user.id)]);
	if (!access.ok) {
		if (access.error.code === 'not_found') notFound();
		throw access.error;
	}

	return (
		<>
			<RememberWorkspace workspaceId={workspaceId} />
			<ReportRunToasts workspaceId={workspaceId} />
			{/* A tour that cannot be read is not shown, rather than shown again. */}
			{tour.ok && !tour.data.seen ? <ProductTour /> : null}
			{children}
		</>
	);
}
