'use client';

import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { useEmailParam } from '../_lib/use-email-param';
import { OtpForm } from './otp-form';

/** Email verification code; verifying signs the user in. */
export function VerifyEmailForm() {
	const router = useRouter();
	const email = useEmailParam();

	const verify = async (otp: string) => {
		const { error } = await authClient.emailOtp.verifyEmail({ email, otp });
		if (!error) router.replace('/onboarding');
		return error;
	};

	const resend = async () => (await authClient.emailOtp.sendVerificationOtp({ email, type: 'email-verification' })).error;

	return <OtpForm onResend={resend} onVerify={verify} />;
}
