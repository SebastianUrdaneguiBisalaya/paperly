/**
 * Better Auth React client, with the plugins matching the server configuration.
 *
 * @example
 * ```ts
 * import { createAuthClient } from '@paperly/auth/client';
 *
 * export const authClient = createAuthClient({ onTwoFactorRedirect: () => router.push('/sign-in/verify') });
 *
 * await authClient.signUp.email({ email, password, name });
 * await authClient.emailOtp.verifyEmail({ email, otp });
 * await authClient.signIn.email({ email, password }); // → twoFactorRedirect
 * await authClient.twoFactor.sendOtp();
 * await authClient.twoFactor.verifyOtp({ code });
 * await authClient.signIn.social({ provider: 'google' });
 * await authClient.emailOtp.requestPasswordReset({ email });
 * await authClient.emailOtp.resetPassword({ email, otp, password });
 * ```
 *
 * @module
 */

import { emailOTPClient, twoFactorClient } from 'better-auth/client/plugins';
import { createAuthClient as createBetterAuthClient } from 'better-auth/react';

/** Options for {@link createAuthClient}. */
export interface AuthClientOptions {
	/** Base URL of the auth server. Defaults to the current origin. */
	readonly baseURL?: string;
	/** Called when an email + password sign-in needs the OTP step. */
	readonly onTwoFactorRedirect?: () => void | Promise<void>;
}

/**
 * Creates the auth client used by the web app.
 *
 * @param options - Base URL and the two-factor redirect handler.
 */
export function createAuthClient(options: AuthClientOptions = {}) {
	return createBetterAuthClient({
		baseURL: options.baseURL,
		plugins: [emailOTPClient(), twoFactorClient({ onTwoFactorRedirect: options.onTwoFactorRedirect })],
	});
}
