'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FieldError, FieldGroup, FieldSeparator } from '@paperly/ui/components/field';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../_lib/errors';
import { signInSchema } from '../_lib/schemas';
import { GoogleButton } from './google-button';
import { SubmitButton } from './submit-button';
import { TextField } from './text-field';

/**
 * Email + password sign-in. A correct password always leads to the emailed
 * second-factor code; an unverified account is sent to email verification
 * (Better Auth emails that code on the sign-in attempt).
 */
export function SignInForm() {
	const router = useRouter();
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		setError,
	} = useForm({ defaultValues: { email: '', password: '' }, resolver: zodResolver(signInSchema) });

	const onSubmit = handleSubmit(async ({ email, password }) => {
		const { data, error } = await authClient.signIn.email({ email, password });
		if (error) {
			if (error.code === 'EMAIL_NOT_VERIFIED') {
				router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
				return;
			}
			setError('root', { message: authErrorMessage(error) });
			return;
		}
		if (data && 'twoFactorRedirect' in data && data.twoFactorRedirect) {
			const sent = await authClient.twoFactor.sendOtp();
			if (sent.error) {
				setError('root', { message: authErrorMessage(sent.error) });
				return;
			}
			router.push(`/auth/sign-in/verify?email=${encodeURIComponent(email)}`);
			return;
		}
		router.replace('/onboarding');
	});

	return (
		<FieldGroup>
			<GoogleButton />
			<FieldSeparator>o</FieldSeparator>
			<form noValidate onSubmit={onSubmit}>
				<FieldGroup>
					<TextField autoComplete='email' error={errors.email?.message} id='email' label='Correo electrónico' placeholder='tu@correo.com' type='email' {...register('email')} />
					<TextField
						action={
							<Link className='text-muted-foreground text-sm underline-offset-4 hover:text-foreground hover:underline' href='/auth/forgot-password'>
								¿Olvidaste tu contraseña?
							</Link>
						}
						autoComplete='current-password'
						error={errors.password?.message}
						id='password'
						label='Contraseña'
						type='password'
						{...register('password')}
					/>
					<FieldError>{errors.root?.message}</FieldError>
					<SubmitButton pending={isSubmitting}>Iniciar sesión</SubmitButton>
				</FieldGroup>
			</form>
		</FieldGroup>
	);
}
