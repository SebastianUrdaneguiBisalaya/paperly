import type { Metadata } from 'next';
import Link from 'next/link';
import { getT } from '@/lib/i18n';
import { AuthCard } from '../_components/auth-card';
import { ForgotPasswordForm } from '../_components/forgot-password-form';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.forgotPassword.title') };
}

export default async function ForgotPasswordPage() {
	const t = await getT();
	return (
		<AuthCard description={t('auth.forgotPassword.description')} footer={<Link href='/auth/sign-in'>{t('auth.backToSignIn')}</Link>} title={t('auth.forgotPassword.title')}>
			<ForgotPasswordForm />
		</AuthCard>
	);
}
