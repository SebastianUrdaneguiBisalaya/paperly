'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@paperly/i18n/react';
import { FieldError, FieldGroup } from '@paperly/ui/components/field';
import { toast } from '@paperly/ui/components/toast';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../_lib/errors';
import { resetPasswordSchema } from '../_lib/schemas';
import { useEmailParam } from '../_lib/use-email-param';
import { OtpField } from './otp-field';
import { ResendCodeButton } from './resend-code-button';
import { SubmitButton } from './submit-button';
import { TextField } from './text-field';

/** Emailed code + new password. Every session is revoked, so the user signs in again afterwards. */
export function ResetPasswordForm() {
	const router = useRouter();
	const { t } = useTranslation();
	const email = useEmailParam();
	const {
		control,
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		setError,
	} = useForm({ defaultValues: { confirmPassword: '', otp: '', password: '' }, resolver: zodResolver(resetPasswordSchema(t)) });

	const onSubmit = handleSubmit(async ({ otp, password }) => {
		const { error } = await authClient.emailOtp.resetPassword({ email, otp, password });
		if (error) {
			setError('root', { message: authErrorMessage(error, t) });
			return;
		}
		toast.add({ title: t('auth.resetPassword.success'), type: 'success' });
		router.replace('/auth/sign-in');
	});

	const resend = async () => (await authClient.emailOtp.requestPasswordReset({ email })).error;

	return (
		<form noValidate onSubmit={onSubmit}>
			<FieldGroup>
				<OtpField control={control} name='otp' />
				<TextField autoComplete='new-password' error={errors.password?.message} id='password' label={t('auth.fields.newPassword')} type='password' {...register('password')} />
				<TextField
					autoComplete='new-password'
					error={errors.confirmPassword?.message}
					id='confirmPassword'
					label={t('auth.fields.confirmPassword')}
					type='password'
					{...register('confirmPassword')}
				/>
				<FieldError>{errors.root?.message}</FieldError>
				<div className='flex flex-col gap-2'>
					<SubmitButton pending={isSubmitting}>{t('auth.resetPassword.submit')}</SubmitButton>
					<ResendCodeButton onResend={resend} />
				</div>
			</FieldGroup>
		</form>
	);
}
