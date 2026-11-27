import { getOnboarding } from '@paperly/profiles';
import { SidebarInset, SidebarProvider } from '@paperly/ui/components/sidebar';
import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { getSession } from '@/lib/session';
import { AppSidebar } from './_components/app-sidebar';
import { ContentHeader } from './_components/content-header';
import { QueryProvider } from './_components/query-provider';
import { SettingsDialog } from './_components/settings/settings-dialog';
import { SidebarHotkey } from './_components/sidebar-hotkey';

/**
 * Every page of the app: the sidebar shell renders at once, with its trigger
 * above the content and the settings dialog, and the page waits for the gate. The gate reads the request, so with Cache Components it renders
 * inside `<Suspense>`.
 */
export default function ProtectedLayout({ children }: LayoutProps<'/[lang]'>) {
	return (
		<QueryProvider>
			<SidebarProvider>
				<AppSidebar />
				<SidebarHotkey />
				<SidebarInset className='h-dvh min-h-0'>
					{/* It reads the route segments, which are URL data, so it renders inside <Suspense>. */}
					<Suspense>
						<ContentHeader />
					</Suspense>
					<div className='min-h-0 flex-1 overflow-auto'>
						<Suspense>
							<ProtectedGate>{children}</ProtectedGate>
						</Suspense>
					</div>
				</SidebarInset>
				{/* The settings open over any page from `?settings=`, which is URL data, so it renders inside <Suspense>. */}
				<Suspense>
					<SettingsDialog />
				</Suspense>
			</SidebarProvider>
		</QueryProvider>
	);
}

/** Sends users without a session to sign-in and users who have not completed the onboarding to it. */
async function ProtectedGate({ children }: { readonly children: ReactNode }) {
	const session = await getSession();
	if (!session.ok) redirect('/auth/sign-in');

	const onboarding = await getOnboarding(session.data.user.id);
	if (onboarding.ok && !onboarding.data.completed) redirect('/onboarding');

	return children;
}
