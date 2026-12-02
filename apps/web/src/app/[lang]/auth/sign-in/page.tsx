import { googleCredentials } from '@paperly/auth';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getT } from '@/lib/i18n';
import { AuthCard } from '../_components/auth-card';
import { SignInForm } from '../_components/sign-in-form';

export async function generateMetadata(): Promise<Metadata> {
	const t = await getT();
	return { title: t('auth.signIn.title') };
}

export default async function SignInPage() {
	const t = await getT();
	return (
		<AuthCard
			description={t('auth.signIn.description')}
			footer={
				<>
					{t('auth.signIn.noAccount')} <Link href='/auth/sign-up'>{t('auth.signUp.title')}</Link>
				</>
			}
			title={t('auth.signIn.title')}
		>
			<SignInForm google={googleCredentials !== null} />
		</AuthCard>
	);
}
