import { getOnboarding } from '@paperly/profiles';
import { SidebarInset, SidebarProvider } from '@paperly/ui/components/sidebar';
import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { getSession } from '@/lib/session';
import { AppSidebar } from './_components/app-sidebar';
import { QueryProvider } from './_components/query-provider';

/**
 * Every page of the app: the sidebar shell renders at once, and the page waits
 * for the gate. The gate reads the request, so with Cache Components it renders
 * inside `<Suspense>`.
 */
export default function ProtectedLayout({ children }: LayoutProps<'/[lang]'>) {
	return (
		<QueryProvider>
			<SidebarProvider>
				<AppSidebar />
				<SidebarInset>
					<Suspense>
						<ProtectedGate>{children}</ProtectedGate>
					</Suspense>
				</SidebarInset>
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
