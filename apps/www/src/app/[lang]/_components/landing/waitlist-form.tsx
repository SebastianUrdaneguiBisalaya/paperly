'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import type { Translator } from '@paperly/i18n';
import { useLocale, useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@paperly/ui/components/field';
import { Input } from '@paperly/ui/components/input';
import { Spinner } from '@paperly/ui/components/spinner';
import { MAX_EMAIL_LENGTH, MAX_NAME_LENGTH } from '@paperly/waitlist/schemas';
import { CircleCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

/** The form fields, with messages in the page language. */
function formSchema(t: Translator) {
	return z.object({
		email: z
			.string()
			.trim()
			.max(MAX_EMAIL_LENGTH, { error: t('landing.waitlist.validation.email') })
			.pipe(z.email({ error: t('landing.waitlist.validation.email') })),
		name: z
			.string()
			.trim()
			.min(1, { error: t('landing.waitlist.validation.name') })
			.max(MAX_NAME_LENGTH, { error: t('landing.waitlist.validation.nameMax', { count: MAX_NAME_LENGTH }) }),
		/** Honeypot: hidden from people, filled by bots. */
		website: z.string(),
	});
}

/** What `POST /api/waitlist` answers: only whether it worked and, if not, why. */
const responseSchema = z.object({
	error: z.object({ code: z.string() }).optional(),
	ok: z.boolean(),
});

/** Name and email for the hosted version's waitlist; on success the form is replaced by a confirmation. */
export function WaitlistForm() {
	const { t } = useTranslation();
	const locale = useLocale();
	const [joined, setJoined] = useState(false);
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		setError,
	} = useForm({ defaultValues: { email: '', name: '', website: '' }, resolver: zodResolver(formSchema(t)) });

	const onSubmit = handleSubmit(async values => {
		const response = await fetch('/api/waitlist', {
			body: JSON.stringify({ ...values, locale }),
			headers: { 'Content-Type': 'application/json' },
			method: 'POST',
		}).catch(() => null);
		const parsed = responseSchema.safeParse(await response?.json().catch(() => null));
		if (parsed.success && parsed.data.ok) {
			setJoined(true);
			return;
		}
		const code = parsed.success ? parsed.data.error?.code : undefined;
		const message = code === 'validation_error' ? t('landing.waitlist.errors.rejected') : code === 'rate_limited' ? t('landing.waitlist.errors.rateLimited') : t('landing.waitlist.errors.failed');
		setError('root', { message });
	});

	if (joined) {
		return (
			<div className='flex flex-col items-center justify-center gap-3 text-center' role='status'>
				<CircleCheck aria-hidden className='size-10 shrink-0 text-[rgb(226_200_146)]' strokeWidth={1.5} />
				<p className='text-sm text-white/85'>{t('landing.waitlist.success')}</p>
			</div>
		);
	}

	return (
		<form noValidate onSubmit={onSubmit}>
			<FieldGroup>
				<Field data-invalid={errors.name ? true : undefined}>
					<FieldLabel htmlFor='waitlist-name'>{t('landing.waitlist.name')}</FieldLabel>
					<Input aria-invalid={errors.name ? true : undefined} autoComplete='name' id='waitlist-name' {...register('name')} />
					<FieldError>{errors.name?.message}</FieldError>
				</Field>
				<Field data-invalid={errors.email ? true : undefined}>
					<FieldLabel htmlFor='waitlist-email'>{t('landing.waitlist.email')}</FieldLabel>
					<Input
						aria-invalid={errors.email ? true : undefined}
						autoComplete='email'
						id='waitlist-email'
						placeholder={t('landing.waitlist.emailPlaceholder')}
						type='email'
						{...register('email')}
					/>
					<FieldError>{errors.email?.message}</FieldError>
				</Field>
				{/* Honeypot: off screen and out of the tab order, so only bots fill it. */}
				<div aria-hidden className='absolute -left-[9999px] h-px w-px overflow-hidden'>
					<input autoComplete='off' tabIndex={-1} type='text' {...register('website')} />
				</div>
				<FieldError>{errors.root?.message}</FieldError>
				<Button className='w-full rounded-lg bg-white font-medium text-black hover:bg-white/85' disabled={isSubmitting} size='lg' type='submit'>
					{isSubmitting ? <Spinner /> : null}
					{t('landing.waitlist.submit')}
				</Button>
			</FieldGroup>
		</form>
	);
}
