import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getT } from '@/lib/i18n';
import { EmailStep } from '../../_components/email-step';
import { SignInVerifyForm } from '../../_components/sign-in-verify-form';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.signInVerify.metaTitle') };
}

/** The sign-in code expires after 3 minutes (Better Auth two-factor default). */
export default async function SignInVerifyPage() {
	const t = await getT();
	return (
		<Suspense>
			<EmailStep expiresInMinutes={3} footer={<Link href='/auth/sign-in'>{t('auth.backToSignIn')}</Link>} restartHref='/auth/sign-in' title={t('auth.signInVerify.title')}>
				<SignInVerifyForm />
			</EmailStep>
		</Suspense>
	);
}
