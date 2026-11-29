import { requireSession } from '@paperly/auth';
import { getOnboarding } from '@paperly/profiles';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { type ReactNode, Suspense } from 'react';
import { getT } from '@/lib/i18n';
import { OnboardingQuestionnaire } from './_components/onboarding-questionnaire';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('onboarding.metaTitle') };
}

/** First-time questions, asked once after the account is created. Always dark, like the auth pages, whatever the visitor's theme. */
export default async function OnboardingPage() {
	const t = await getT();
	return (
		<main className='dark flex min-h-dvh items-center justify-center bg-background px-6 py-12 text-foreground [color-scheme:dark]'>
			<div className='flex w-full max-w-lg flex-col gap-8'>
				<div className='mb-4 flex items-center gap-2'>
					<Image alt='' className='invert' height={32} priority src='/paperly-logo.png' width={32} />
					<span className='font-heading font-semibold text-white text-xl tracking-tight'>Paperly</span>
				</div>
				<div className='flex flex-col gap-2'>
					<h1 className='font-heading font-semibold text-3xl tracking-tight'>{t('onboarding.title')}</h1>
					<p className='text-muted-foreground text-sm'>{t('onboarding.description')}</p>
				</div>
				{/* The gate reads the request, so with Cache Components it renders inside <Suspense>. */}
				<Suspense>
					<OnboardingGate>
						<OnboardingQuestionnaire />
					</OnboardingGate>
				</Suspense>
			</div>
		</main>
	);
}

/** Sends users without a session to sign-in and users who completed the onboarding to the app. */
async function OnboardingGate({ children }: { readonly children: ReactNode }) {
	const session = await requireSession(await headers());
	if (!session.ok) redirect('/auth/sign-in');

	const onboarding = await getOnboarding(session.data.user.id);
	if (onboarding.ok && onboarding.data.completed) redirect('/home');

	return children;
}
