'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Field, FieldError } from '@paperly/ui/components/field';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@paperly/ui/components/input-otp';
import { type Control, Controller, type FieldValues, type Path } from 'react-hook-form';
import { OTP_LENGTH } from '../_lib/schemas';

interface OtpFieldProps<T extends FieldValues> {
	readonly control: Control<T>;
	readonly name: Path<T>;
}

const SLOTS = Array.from({ length: OTP_LENGTH }, (_, index) => index);

/** Digit-only code input bound to a react-hook-form field. */
export function OtpField<T extends FieldValues>({ control, name }: OtpFieldProps<T>) {
	const { t } = useTranslation();
	return (
		<Controller
			control={control}
			name={name}
			render={({ field, fieldState }) => (
				<Field className='items-center' data-invalid={fieldState.error ? true : undefined}>
					<InputOTP
						aria-label={t('auth.otp.label')}
						autoComplete='one-time-code'
						autoFocus
						inputMode='numeric'
						maxLength={OTP_LENGTH}
						name={field.name}
						onBlur={field.onBlur}
						onChange={field.onChange}
						pattern='^\d+$'
						ref={field.ref}
						value={field.value}
					>
						<InputOTPGroup className='w-full justify-center *:data-[slot=input-otp-slot]:size-11 *:data-[slot=input-otp-slot]:text-base'>
							{SLOTS.map(index => (
								<InputOTPSlot aria-invalid={fieldState.error ? true : undefined} index={index} key={index} />
							))}
						</InputOTPGroup>
					</InputOTP>
					<FieldError className='text-center'>{fieldState.error?.message}</FieldError>
				</Field>
			)}
		/>
	);
}
