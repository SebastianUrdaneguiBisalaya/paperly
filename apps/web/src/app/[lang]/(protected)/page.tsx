import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@paperly/ui/components/empty';
import { listWorkspaces } from '@paperly/workspaces';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getT } from '@/lib/i18n';
import { LAST_WORKSPACE_COOKIE } from '@/lib/last-workspace';
import { getSession } from '@/lib/session';

/** Opens the last opened workspace (or the first one); without workspaces, invites to create one. */
export default function HomePage() {
	return (
		// It reads the session and the cookies, so with Cache Components it renders inside <Suspense>.
		<Suspense>
			<Home />
		</Suspense>
	);
}

async function Home() {
	const session = await getSession();
	if (!session.ok) redirect('/auth/sign-in');

	const workspaces = await listWorkspaces(session.data.user.id);
	if (workspaces.ok) {
		const lastId = (await cookies()).get(LAST_WORKSPACE_COOKIE)?.value;
		const workspace = workspaces.data.find(item => item.id === lastId) ?? workspaces.data[0];
		if (workspace) redirect(`/w/${workspace.id}`);
	}

	const t = await getT();
	return (
		<Empty className='h-full'>
			<EmptyHeader>
				<EmptyTitle>{t('app.home.emptyTitle')}</EmptyTitle>
				<EmptyDescription>{t('app.home.emptyDescription')}</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}
