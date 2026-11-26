import type { Metadata } from 'next';
import { OnboardingQuestionnaire } from './_components/onboarding-questionnaire';

export const metadata: Metadata = { title: 'Bienvenido · Paperly' };

/*
 * TODO: re-enable before merging. Disabled so the UI can be reviewed without a session.
 *
 * Redirects users without a session to sign-in and users who completed the
 * onboarding to the app. With Cache Components the check must render inside
 * <Suspense>:
 *
 * import { requireSession } from '@paperly/auth';
 * import { getOnboarding } from '@paperly/profiles';
 * import { headers } from 'next/headers';
 * import { redirect } from 'next/navigation';
 * import { Suspense } from 'react';
 *
 * async function OnboardingGate({ children }: { readonly children: ReactNode }) {
 * 	const session = await requireSession(await headers());
 * 	if (!session.ok) redirect('/auth/sign-in');
 * 	const onboarding = await getOnboarding(session.data.user.id);
 * 	if (onboarding.ok && onboarding.data.completed) redirect('/');
 * 	return children;
 * }
 *
 * and in the page: <Suspense><OnboardingGate><OnboardingQuestionnaire /></OnboardingGate></Suspense>
 */

/** First-time questions, asked once after the account is created. */
export default function OnboardingPage() {
	return (
		<main className='flex min-h-dvh items-center justify-center px-6 py-12'>
			<div className='flex w-full max-w-lg flex-col gap-8'>
				<div className='flex flex-col gap-2'>
					<h1 className='font-heading font-semibold text-3xl tracking-tight'>Te damos la bienvenida</h1>
					<p className='text-muted-foreground text-sm'>Unas preguntas rápidas para adaptar Paperly a tu forma de investigar.</p>
				</div>
				<OnboardingQuestionnaire />
			</div>
		</main>
	);
}
