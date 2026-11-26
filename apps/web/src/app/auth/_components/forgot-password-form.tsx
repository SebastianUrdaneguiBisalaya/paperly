'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FieldError, FieldGroup } from '@paperly/ui/components/field';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../_lib/errors';
import { forgotPasswordSchema } from '../_lib/schemas';
import { SubmitButton } from './submit-button';
import { TextField } from './text-field';

/** Asks for a password reset code by email, then moves on to the reset page. */
export function ForgotPasswordForm() {
	const router = useRouter();
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		setError,
	} = useForm({ defaultValues: { email: '' }, resolver: zodResolver(forgotPasswordSchema) });

	const onSubmit = handleSubmit(async ({ email }) => {
		const { error } = await authClient.emailOtp.requestPasswordReset({ email });
		if (error) {
			setError('root', { message: authErrorMessage(error) });
			return;
		}
		router.push(`/auth/reset-password?email=${encodeURIComponent(email)}`);
	});

	return (
		<form noValidate onSubmit={onSubmit}>
			<FieldGroup>
				<TextField autoComplete='email' error={errors.email?.message} id='email' label='Correo electrónico' placeholder='tu@correo.com' type='email' {...register('email')} />
				<FieldError>{errors.root?.message}</FieldError>
				<SubmitButton pending={isSubmitting}>Enviar código</SubmitButton>
			</FieldGroup>
		</form>
	);
}
