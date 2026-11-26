'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslation } from '@paperly/i18n/react';
import { FieldError, FieldGroup } from '@paperly/ui/components/field';
import { useForm } from 'react-hook-form';
import { type AuthClientError, authErrorMessage } from '../_lib/errors';
import { otpSchema } from '../_lib/schemas';
import { OtpField } from './otp-field';
import { ResendCodeButton } from './resend-code-button';
import { SubmitButton } from './submit-button';

interface OtpFormProps {
	/** Sends a new code; returns the error, if any. */
	readonly onResend: () => Promise<AuthClientError | null>;
	/** Checks the code; returns the error, if any. Navigation on success is up to the caller. */
	readonly onVerify: (otp: string) => Promise<AuthClientError | null>;
}

/** Code-only verification form shared by email verification and the sign-in second factor. */
export function OtpForm({ onResend, onVerify }: OtpFormProps) {
	const { t } = useTranslation();
	const {
		control,
		formState: { errors, isSubmitting },
		handleSubmit,
		setError,
	} = useForm({ defaultValues: { otp: '' }, resolver: zodResolver(otpSchema(t)) });

	const onSubmit = handleSubmit(async ({ otp }) => {
		const error = await onVerify(otp);
		if (error) setError('root', { message: authErrorMessage(error, t) });
	});

	return (
		<form noValidate onSubmit={onSubmit}>
			<FieldGroup>
				<OtpField control={control} name='otp' />
				<FieldError className='text-center'>{errors.root?.message}</FieldError>
				<div className='flex flex-col gap-2'>
					<SubmitButton pending={isSubmitting}>{t('auth.otp.submit')}</SubmitButton>
					<ResendCodeButton onResend={onResend} />
				</div>
			</FieldGroup>
		</form>
	);
}
