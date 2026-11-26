'use client';

import { useTranslation } from '@paperly/i18n/react';
import { Button } from '@paperly/ui/components/button';
import { toast } from '@paperly/ui/components/toast';
import { useEffect, useState } from 'react';
import { type AuthClientError, authErrorMessage } from '../_lib/errors';

/** Seconds the user waits before asking for another code. */
const COOLDOWN_SECONDS = 60;

interface ResendCodeButtonProps {
	/** Sends a new code; returns the error, if any. */
	readonly onResend: () => Promise<AuthClientError | null>;
}

/** "Resend code" button, locked for a cooldown after every send (a code was just sent when it mounts). */
export function ResendCodeButton({ onResend }: ResendCodeButtonProps) {
	const { t } = useTranslation();
	const [secondsLeft, setSecondsLeft] = useState(COOLDOWN_SECONDS);
	const [pending, setPending] = useState(false);

	useEffect(() => {
		if (secondsLeft <= 0) return;
		const timeout = setTimeout(() => setSecondsLeft(seconds => seconds - 1), 1000);
		return () => clearTimeout(timeout);
	}, [secondsLeft]);

	const resend = async () => {
		setPending(true);
		const error = await onResend();
		setPending(false);
		if (error) {
			toast.add({ title: authErrorMessage(error, t), type: 'error' });
			return;
		}
		toast.add({ title: t('auth.otp.resent'), type: 'success' });
		setSecondsLeft(COOLDOWN_SECONDS);
	};

	return (
		<Button className='w-full' disabled={pending || secondsLeft > 0} onClick={resend} type='button' variant='ghost'>
			{secondsLeft > 0 ? t('auth.otp.resendIn', { seconds: secondsLeft }) : t('auth.otp.resend')}
		</Button>
	);
}
