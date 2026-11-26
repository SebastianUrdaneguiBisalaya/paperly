import type { Metadata } from 'next';
import Link from 'next/link';
import { getT } from '@/lib/i18n';
import { AuthCard } from '../_components/auth-card';
import { SignUpForm } from '../_components/sign-up-form';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.signUp.title') };
}

export default async function SignUpPage() {
	const t = await getT();
	return (
		<AuthCard
			description={t('auth.signUp.description')}
			footer={
				<>
					{t('auth.signUp.hasAccount')} <Link href='/auth/sign-in'>{t('auth.signIn.title')}</Link>
				</>
			}
			title={t('auth.signUp.title')}
		>
			<SignUpForm />
		</AuthCard>
	);
}
