import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthCard } from '../_components/auth-card';
import { SignUpForm } from '../_components/sign-up-form';

export const metadata: Metadata = { title: 'Crear cuenta · Paperly' };

export default function SignUpPage() {
	return (
		<AuthCard
			description='Un espacio de investigación que crece con tus documentos y respalda cada respuesta.'
			footer={
				<>
					¿Ya tienes una cuenta? <Link href='/auth/sign-in'>Iniciar sesión</Link>
				</>
			}
			title='Crear cuenta'
		>
			<SignUpForm />
		</AuthCard>
	);
}
