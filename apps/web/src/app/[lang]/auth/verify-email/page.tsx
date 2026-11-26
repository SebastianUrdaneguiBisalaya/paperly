import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getT } from '@/lib/i18n';
import { EmailStep } from '../_components/email-step';
import { VerifyEmailForm } from '../_components/verify-email-form';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.verifyEmail.title') };
}

/** The verification code expires after 5 minutes (Better Auth email OTP default). */
export default async function VerifyEmailPage() {
	const t = await getT();
	return (
		<Suspense>
			<EmailStep expiresInMinutes={5} footer={<Link href='/auth/sign-in'>{t('auth.backToSignIn')}</Link>} restartHref='/auth/sign-up' title={t('auth.verifyEmail.title')}>
				<VerifyEmailForm />
			</EmailStep>
		</Suspense>
	);
}
