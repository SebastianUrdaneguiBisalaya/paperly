import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '../_components/auth-card';
import { ForgotPasswordForm } from '../_components/forgot-password-form';

export const metadata: Metadata = { title: 'Recuperar contraseña · Paperly' };

export default function ForgotPasswordPage() {
	return (
		<AuthCard description='Te enviaremos un código para crear una contraseña nueva.' footer={<Link href='/auth/sign-in'>Volver a iniciar sesión</Link>} title='Recuperar contraseña'>
			<ForgotPasswordForm />
		</AuthCard>
	);
}
