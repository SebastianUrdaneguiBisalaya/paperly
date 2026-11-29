'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AVATAR_CONTENT_TYPES, accountKeys, type Me, meQuery, useDeleteAccount, useSendDeletionCode, useUploadAvatar } from '@paperly/client';
import { useTranslation } from '@paperly/i18n/react';
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@paperly/ui/components/alert-dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@paperly/ui/components/avatar';
import { Button } from '@paperly/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@paperly/ui/components/card';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@paperly/ui/components/field';
import { Input } from '@paperly/ui/components/input';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@paperly/ui/components/input-otp';
import { Progress } from '@paperly/ui/components/progress';
import { Skeleton } from '@paperly/ui/components/skeleton';
import { Spinner } from '@paperly/ui/components/spinner';
import { toast } from '@paperly/ui/components/toast';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useForm } from 'react-hook-form';
import { authClient } from '@/lib/auth-client';
import { authErrorMessage } from '../../../auth/_lib/errors';
import { accountNameSchema, changePasswordSchema, OTP_LENGTH } from '../../../auth/_lib/schemas';

/** `react-dropzone`'s `accept`: the avatar image types. */
const ACCEPT = Object.fromEntries(AVATAR_CONTENT_TYPES.map(type => [type, []]));

/** The account section: profile (avatar, name, email), changing the password when there is one, and deleting the account. */
export function AccountSettings() {
	const { t } = useTranslation();
	const me = useQuery(meQuery());

	if (me.isPending) return <Skeleton className='h-72 w-full rounded-xl' />;
	if (me.isError) return <p className='text-destructive text-sm'>{t('app.settings.account.loadFailed')}</p>;

	return (
		<div className='flex flex-col gap-6'>
			<ProfileCard user={me.data.user} />
			{me.data.user.signIn.password ? <PasswordCard /> : null}
			<DeleteAccountCard email={me.data.user.email} />
		</div>
	);
}

interface ProfileCardProps {
	readonly user: Me['user'];
}

function ProfileCard({ user }: ProfileCardProps) {
	const { t } = useTranslation();
	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.account.title')}</CardTitle>
				<CardDescription>{t('app.settings.account.description')}</CardDescription>
			</CardHeader>
			<CardContent>
				<FieldGroup>
					<AvatarField user={user} />
					<NameForm name={user.name} />
					<Field>
						<FieldLabel htmlFor='account-email'>{t('app.settings.account.email')}</FieldLabel>
						<Input disabled id='account-email' readOnly value={user.email} />
						<FieldDescription>{t('app.settings.account.emailDescription')}</FieldDescription>
					</Field>
				</FieldGroup>
			</CardContent>
		</Card>
	);
}

/** The avatar; a user without Google can upload their own. */
function AvatarField({ user }: ProfileCardProps) {
	const { t } = useTranslation();
	const { percent, upload } = useUploadAvatar();
	const canUpload = user.signIn.password && !user.signIn.google;
	const { getInputProps, open } = useDropzone({
		accept: ACCEPT,
		disabled: !canUpload,
		maxFiles: 1,
		multiple: false,
		noDrag: true,
		onDrop: ([file]) => {
			if (!file) return void toast.add({ title: t('app.settings.account.avatarInvalid'), type: 'error' });
			upload.mutate(file, {
				onError: error => toast.add({ title: t(error.code === 'validation_error' ? 'app.settings.account.avatarInvalid' : 'app.settings.account.avatarUploadFailed'), type: 'error' }),
				onSuccess: () => toast.add({ title: t('app.settings.account.avatarUploaded'), type: 'success' }),
			});
		},
	});

	return (
		<Field orientation='horizontal'>
			<div className='flex w-16 shrink-0 flex-col gap-2'>
				<Avatar className='size-16'>
					{user.image ? <AvatarImage alt={user.name} src={user.image} /> : null}
					<AvatarFallback className='text-lg'>{initials(user.name)}</AvatarFallback>
				</Avatar>
				{percent === null ? null : <Progress aria-label={t('app.settings.account.avatarUploading')} value={percent} />}
			</div>
			<div className='flex flex-col gap-1'>
				<FieldLabel>{t('app.settings.account.avatar')}</FieldLabel>
				{canUpload ? (
					<>
						<input {...getInputProps()} />
						<div>
							<Button disabled={upload.isPending} onClick={open} size='sm' type='button' variant='outline'>
								{upload.isPending ? <Spinner /> : null}
								{t('app.settings.account.changeAvatar')}
							</Button>
						</div>
						<FieldDescription>{t('app.settings.account.avatarDescription')}</FieldDescription>
					</>
				) : (
					<FieldDescription>{t('app.settings.account.avatarFromGoogle')}</FieldDescription>
				)}
			</div>
		</Field>
	);
}

/** Changes the name with Better Auth, then refetches the account. */
function NameForm({ name }: { readonly name: string }) {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const {
		formState: { errors, isDirty, isSubmitting },
		handleSubmit,
		register,
		reset,
	} = useForm({ defaultValues: { name }, resolver: zodResolver(accountNameSchema(t)) });

	useEffect(() => reset({ name }), [name, reset]);

	const onSubmit = handleSubmit(async values => {
		const { error } = await authClient.updateUser({ name: values.name });
		if (error) return void toast.add({ title: t('app.settings.account.saveFailed'), type: 'error' });
		await queryClient.invalidateQueries({ queryKey: accountKeys.all });
		toast.add({ title: t('app.settings.account.nameSaved'), type: 'success' });
	});

	return (
		<form noValidate onSubmit={onSubmit}>
			<Field data-invalid={errors.name ? true : undefined}>
				<FieldLabel htmlFor='account-name'>{t('app.settings.account.name')}</FieldLabel>
				<div className='flex gap-2'>
					<Input aria-invalid={errors.name ? true : undefined} autoComplete='name' id='account-name' {...register('name')} />
					<Button disabled={!isDirty || isSubmitting} type='submit'>
						{isSubmitting ? <Spinner /> : null}
						{t('app.settings.account.save')}
					</Button>
				</div>
				<FieldError>{errors.name?.message}</FieldError>
			</Field>
		</form>
	);
}

/** Changes the password with Better Auth and signs out the other sessions. */
function PasswordCard() {
	const { t } = useTranslation();
	const {
		formState: { errors, isSubmitting },
		handleSubmit,
		register,
		reset,
		setError,
	} = useForm({ defaultValues: { confirmPassword: '', currentPassword: '', password: '' }, resolver: zodResolver(changePasswordSchema(t)) });

	const onSubmit = handleSubmit(async values => {
		const { error } = await authClient.changePassword({ currentPassword: values.currentPassword, newPassword: values.password, revokeOtherSessions: true });
		if (error) return void setError('root', { message: authErrorMessage(error, t) });
		reset();
		toast.add({ title: t('app.settings.password.success'), type: 'success' });
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.password.title')}</CardTitle>
				<CardDescription>{t('app.settings.password.description')}</CardDescription>
			</CardHeader>
			<CardContent>
				<form noValidate onSubmit={onSubmit}>
					<FieldGroup>
						<Field data-invalid={errors.currentPassword ? true : undefined}>
							<FieldLabel htmlFor='current-password'>{t('app.settings.password.currentPassword')}</FieldLabel>
							<Input aria-invalid={errors.currentPassword ? true : undefined} autoComplete='current-password' id='current-password' type='password' {...register('currentPassword')} />
							<FieldError>{errors.currentPassword?.message}</FieldError>
						</Field>
						<Field data-invalid={errors.password ? true : undefined}>
							<FieldLabel htmlFor='new-password'>{t('app.settings.password.newPassword')}</FieldLabel>
							<Input aria-invalid={errors.password ? true : undefined} autoComplete='new-password' id='new-password' type='password' {...register('password')} />
							<FieldError>{errors.password?.message}</FieldError>
						</Field>
						<Field data-invalid={errors.confirmPassword ? true : undefined}>
							<FieldLabel htmlFor='confirm-password'>{t('app.settings.password.confirmPassword')}</FieldLabel>
							<Input aria-invalid={errors.confirmPassword ? true : undefined} autoComplete='new-password' id='confirm-password' type='password' {...register('confirmPassword')} />
							<FieldError>{errors.confirmPassword?.message}</FieldError>
						</Field>
						<FieldError>{errors.root?.message}</FieldError>
						<div>
							<Button disabled={isSubmitting} type='submit'>
								{isSubmitting ? <Spinner /> : null}
								{t('app.settings.password.submit')}
							</Button>
						</div>
					</FieldGroup>
				</form>
			</CardContent>
		</Card>
	);
}

const OTP_SLOTS = Array.from({ length: OTP_LENGTH }, (_, index) => index);

/** Opens the dialog that deletes the account. */
function DeleteAccountCard({ email }: { readonly email: string }) {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);
	return (
		<Card>
			<CardHeader>
				<CardTitle>{t('app.settings.deleteAccount.title')}</CardTitle>
				<CardDescription>{t('app.settings.deleteAccount.description')}</CardDescription>
			</CardHeader>
			<CardContent>
				<Button onClick={() => setOpen(true)} type='button' variant='destructive'>
					{t('app.settings.deleteAccount.open')}
				</Button>
				<DeleteAccountDialog email={email} onOpenChange={setOpen} open={open} />
			</CardContent>
		</Card>
	);
}

interface DeleteAccountDialogProps {
	readonly email: string;
	readonly onOpenChange: (open: boolean) => void;
	readonly open: boolean;
}

/**
 * Emails a code, then deletes the account with it. On success the user is
 * signed out and the page reloads on sign-in, dropping every cached query.
 */
function DeleteAccountDialog({ email, onOpenChange, open }: DeleteAccountDialogProps) {
	const { t } = useTranslation();
	const sendCode = useSendDeletionCode();
	const deleteAccount = useDeleteAccount();
	const [sent, setSent] = useState(false);
	const [code, setCode] = useState('');
	const [invalid, setInvalid] = useState(false);

	useEffect(() => {
		if (!open) return;
		setSent(false);
		setCode('');
		setInvalid(false);
	}, [open]);

	const send = () => {
		sendCode.mutate(undefined, {
			onError: () => toast.add({ title: t('app.settings.deleteAccount.sendFailed'), type: 'error' }),
			onSuccess: () => {
				setSent(true);
				setCode('');
				setInvalid(false);
			},
		});
	};

	const confirm = () => {
		if (code.length !== OTP_LENGTH) return;
		deleteAccount.mutate(code, {
			onError: error => {
				if (error.code === 'validation_error') return setInvalid(true);
				toast.add({ title: t('app.settings.deleteAccount.deleteFailed'), type: 'error' });
			},
			onSuccess: async () => {
				// The sessions are already gone; this only clears the session cookie.
				await authClient.signOut();
				window.location.assign('/auth/sign-in');
			},
		});
	};

	const pending = sendCode.isPending || deleteAccount.isPending || deleteAccount.isSuccess;

	return (
		<AlertDialog onOpenChange={onOpenChange} open={open}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t('app.settings.deleteAccount.dialogTitle')}</AlertDialogTitle>
					<AlertDialogDescription>{t('app.settings.deleteAccount.dialogDescription')}</AlertDialogDescription>
				</AlertDialogHeader>
				{sent ? (
					<Field className='items-center' data-invalid={invalid ? true : undefined}>
						<FieldDescription className='text-center'>{t('app.settings.deleteAccount.codeDescription', { count: OTP_LENGTH, email })}</FieldDescription>
						<InputOTP
							aria-label={t('auth.otp.label')}
							autoComplete='one-time-code'
							autoFocus
							inputMode='numeric'
							maxLength={OTP_LENGTH}
							onChange={value => {
								setCode(value);
								setInvalid(false);
							}}
							pattern='^\d+$'
							value={code}
						>
							<InputOTPGroup className='w-full justify-center'>
								{OTP_SLOTS.map(index => (
									<InputOTPSlot aria-invalid={invalid ? true : undefined} index={index} key={index} />
								))}
							</InputOTPGroup>
						</InputOTP>
						<FieldError className='text-center'>{invalid ? t('app.settings.deleteAccount.codeInvalid') : null}</FieldError>
						<Button disabled={pending} onClick={send} size='sm' type='button' variant='link'>
							{t('app.settings.deleteAccount.resend')}
						</Button>
					</Field>
				) : null}
				<AlertDialogFooter>
					<AlertDialogCancel disabled={deleteAccount.isPending || deleteAccount.isSuccess}>{t('app.settings.deleteAccount.cancel')}</AlertDialogCancel>
					{sent ? (
						<AlertDialogAction disabled={code.length !== OTP_LENGTH || pending} onClick={confirm} variant='destructive'>
							{deleteAccount.isPending || deleteAccount.isSuccess ? <Spinner /> : null}
							{t('app.settings.deleteAccount.confirm')}
						</AlertDialogAction>
					) : (
						<AlertDialogAction disabled={pending} onClick={send} variant='destructive'>
							{sendCode.isPending ? <Spinner /> : null}
							{t('app.settings.deleteAccount.sendCode')}
						</AlertDialogAction>
					)}
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}

/** Up to two initials, e.g. `Ana María` → `AM`. */
function initials(name: string): string {
	return name
		.trim()
		.split(/\s+/)
		.slice(0, 2)
		.map(part => part.charAt(0).toUpperCase())
		.join('');
}
