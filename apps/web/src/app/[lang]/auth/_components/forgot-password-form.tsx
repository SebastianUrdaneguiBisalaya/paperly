'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@paperly/i18n/react';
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
	const { t } = useTranslation();
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		setError,
	} = useForm({ defaultValues: { email: '' }, resolver: zodResolver(forgotPasswordSchema(t)) });

	const onSubmit = handleSubmit(async ({ email }) => {
		const { error } = await authClient.emailOtp.requestPasswordReset({ email });
		if (error) {
			setError('root', { message: authErrorMessage(error, t) });
			return;
		}
		router.push(`/auth/reset-password?email=${encodeURIComponent(email)}`);
	});

	return (
		<form noValidate onSubmit={onSubmit}>
			<FieldGroup>
				<TextField
					autoComplete='email'
					error={errors.email?.message}
					id='email'
					label={t('auth.fields.email')}
					placeholder={t('auth.fields.emailPlaceholder')}
					type='email'
					{...register('email')}
				/>
				<FieldError>{errors.root?.message}</FieldError>
				<SubmitButton pending={isSubmitting}>{t('auth.forgotPassword.submit')}</SubmitButton>
			</FieldGroup>
		</form>
	);
}
