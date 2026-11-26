'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@paperly/i18n/react';
import { FieldError, FieldGroup } from '@paperly/ui/components/field';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../_lib/errors';
import { signUpSchema } from '../_lib/schemas';
import { SubmitButton } from './submit-button';
import { TextField } from './text-field';

/** Email + password sign-up (Google accounts are created from the sign-in page). Better Auth emails a verification code, entered on the next page. */
export function SignUpForm() {
	const router = useRouter();
	const { t } = useTranslation();
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		setError,
	} = useForm({ defaultValues: { confirmPassword: '', email: '', name: '', password: '' }, resolver: zodResolver(signUpSchema(t)) });

	const onSubmit = handleSubmit(async ({ email, name, password }) => {
		const { error } = await authClient.signUp.email({ email, name, password });
		if (error) {
			setError('root', { message: authErrorMessage(error, t) });
			return;
		}
		router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
	});

	return (
		<form noValidate onSubmit={onSubmit}>
			<FieldGroup>
				<TextField autoComplete='name' error={errors.name?.message} id='name' label={t('auth.fields.name')} {...register('name')} />
				<TextField
					autoComplete='email'
					error={errors.email?.message}
					id='email'
					label={t('auth.fields.email')}
					placeholder={t('auth.fields.emailPlaceholder')}
					type='email'
					{...register('email')}
				/>
				<TextField autoComplete='new-password' error={errors.password?.message} id='password' label={t('auth.fields.password')} type='password' {...register('password')} />
				<TextField
					autoComplete='new-password'
					error={errors.confirmPassword?.message}
					id='confirmPassword'
					label={t('auth.fields.confirmPassword')}
					type='password'
					{...register('confirmPassword')}
				/>
				<FieldError>{errors.root?.message}</FieldError>
				<SubmitButton pending={isSubmitting}>{t('auth.signUp.submit')}</SubmitButton>
			</FieldGroup>
		</form>
	);
}
