import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '../_components/auth-card';
import { SignInForm } from '../_components/sign-in-form';

export const metadata: Metadata = { title: 'Iniciar sesión · Paperly' };

export default function SignInPage() {
	return (
		<AuthCard
			description='Accede para seguir conversando con tus documentos.'
			footer={
				<>
					¿No tienes una cuenta? <Link href='/auth/sign-up'>Crear cuenta</Link>
				</>
			}
			title='Iniciar sesión'
		>
			<SignInForm />
		</AuthCard>
	);
}
