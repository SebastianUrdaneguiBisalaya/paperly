'use client';

import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { OtpForm } from './otp-form';

/** Second factor of the email + password sign-in: the code emailed after the password. */
export function SignInVerifyForm() {
	const router = useRouter();

	const verify = async (code: string) => {
		const { error } = await authClient.twoFactor.verifyOtp({ code });
		if (!error) router.replace('/onboarding');
		return error;
	};

	const resend = async () => (await authClient.twoFactor.sendOtp()).error;

	return <OtpForm onResend={resend} onVerify={verify} />;
}
