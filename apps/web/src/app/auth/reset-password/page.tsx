import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { EmailStep } from '../_components/email-step';
import { ResetPasswordForm } from '../_components/reset-password-form';

export const metadata: Metadata = { title: 'Cambiar contraseña · Paperly' };

/** The reset code expires after 5 minutes (Better Auth email OTP default). */
export default function ResetPasswordPage() {
	return (
		<Suspense>
			<EmailStep expiresInMinutes={5} footer={<Link href='/auth/sign-in'>Volver a iniciar sesión</Link>} ifAccountExists restartHref='/auth/forgot-password' title='Cambiar contraseña'>
				<ResetPasswordForm />
			</EmailStep>
		</Suspense>
	);
}
