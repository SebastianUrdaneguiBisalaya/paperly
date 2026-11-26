import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getT } from '@/lib/i18n';
import { EmailStep } from '../_components/email-step';
import { ResetPasswordForm } from '../_components/reset-password-form';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.resetPassword.title') };
}

/** The reset code expires after 5 minutes (Better Auth email OTP default). */
export default async function ResetPasswordPage() {
	const t = await getT();
	return (
		<Suspense>
			<EmailStep
				expiresInMinutes={5}
				footer={<Link href='/auth/sign-in'>{t('auth.backToSignIn')}</Link>}
				ifAccountExists
				restartHref='/auth/forgot-password'
				title={t('auth.resetPassword.title')}
			>
				<ResetPasswordForm />
			</EmailStep>
		</Suspense>
	);
}
