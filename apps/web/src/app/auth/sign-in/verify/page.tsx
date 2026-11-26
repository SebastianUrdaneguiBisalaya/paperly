import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { EmailStep } from '../../_components/email-step';
import { SignInVerifyForm } from '../../_components/sign-in-verify-form';

export const metadata: Metadata = { title: 'Verificar inicio de sesión · Paperly' };

/** The sign-in code expires after 3 minutes (Better Auth two-factor default). */
export default function SignInVerifyPage() {
	return (
		<Suspense>
			<EmailStep expiresInMinutes={3} footer={<Link href='/auth/sign-in'>Volver a iniciar sesión</Link>} restartHref='/auth/sign-in' title='Verifica tu inicio de sesión'>
				<SignInVerifyForm />
			</EmailStep>
		</Suspense>
	);
}
