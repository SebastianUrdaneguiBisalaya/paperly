'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FieldError, FieldGroup, FieldSeparator } from '@paperly/ui/components/field';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../_lib/errors';
import { signUpSchema } from '../_lib/schemas';
import { GoogleButton } from './google-button';
import { SubmitButton } from './submit-button';
import { TextField } from './text-field';

/** Email + password sign-up. Better Auth emails a verification code, entered on the next page. */
export function SignUpForm() {
	const router = useRouter();
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		setError,
	} = useForm({ defaultValues: { confirmPassword: '', email: '', name: '', password: '' }, resolver: zodResolver(signUpSchema) });

	const onSubmit = handleSubmit(async ({ email, name, password }) => {
		const { error } = await authClient.signUp.email({ email, name, password });
		if (error) {
			setError('root', { message: authErrorMessage(error) });
			return;
		}
		router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
	});

	return (
		<FieldGroup>
			<GoogleButton />
			<FieldSeparator>o</FieldSeparator>
			<form noValidate onSubmit={onSubmit}>
				<FieldGroup>
					<TextField autoComplete='name' error={errors.name?.message} id='name' label='Nombre' {...register('name')} />
					<TextField autoComplete='email' error={errors.email?.message} id='email' label='Correo electrónico' placeholder='tu@correo.com' type='email' {...register('email')} />
					<TextField autoComplete='new-password' error={errors.password?.message} id='password' label='Contraseña' type='password' {...register('password')} />
					<TextField autoComplete='new-password' error={errors.confirmPassword?.message} id='confirmPassword' label='Confirmar contraseña' type='password' {...register('confirmPassword')} />
					<FieldError>{errors.root?.message}</FieldError>
					<SubmitButton pending={isSubmitting}>Crear cuenta</SubmitButton>
				</FieldGroup>
			</form>
		</FieldGroup>
	);
}
