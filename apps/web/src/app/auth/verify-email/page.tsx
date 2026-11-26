import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { EmailStep } from '../_components/email-step';
import { VerifyEmailForm } from '../_components/verify-email-form';

export const metadata: Metadata = { title: 'Verificar correo · Paperly' };

/** The verification code expires after 5 minutes (Better Auth email OTP default). */
export default function VerifyEmailPage() {
	return (
		<Suspense>
			<EmailStep expiresInMinutes={5} footer={<Link href='/auth/sign-in'>Volver a iniciar sesión</Link>} restartHref='/auth/sign-up' title='Verifica tu correo'>
				<VerifyEmailForm />
			</EmailStep>
		</Suspense>
	);
}
