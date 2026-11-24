/**
 * Better Auth server configuration.
 *
 * Flows:
 * - **Google**: signing in creates the account when needed and authenticates directly.
 * - **Email + password sign-up**: the account must be verified with an emailed OTP
 *   (`emailOtp.verifyEmail`); verifying signs the user in.
 * - **Email + password sign-in**: after the password, an emailed OTP is always required
 *   (`twoFactor.sendOtp` + `twoFactor.verifyOtp`).
 * - **Forgot password**: `emailOtp.requestPasswordReset` emails an OTP, then
 *   `emailOtp.resetPassword` takes the OTP and the new password.
 * - Every new account (email or Google) receives a welcome email.
 *
 * @module
 */

import { db } from '@paperly/database';
import * as schema from '@paperly/database/schema';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP, twoFactor } from 'better-auth/plugins';
import { z } from 'zod';
import { sendOtpEmail, sendWelcomeEmail } from './emails';
import { env } from './env';

const verifyOtpBodySchema = z.object({ trustDevice: z.boolean().optional() });

export const auth = betterAuth({
	appName: 'Paperly',
	baseURL: env.BETTER_AUTH_URL,
	database: drizzleAdapter(db, { provider: 'pg', schema }),
	databaseHooks: {
		user: {
			create: {
				/** Sends the welcome email to every new account, whatever the sign-up method. */
				after: async user => {
					await sendWelcomeEmail(user);
				},
				/**
				 * Enables the OTP second factor on every account, so any email + password
				 * sign-in requires a code. Google sign-ins are not affected.
				 */
				before: async user => {
					return await Promise.resolve({ data: { ...user, twoFactorEnabled: true } });
				},
			},
		},
	},
	/** Endpoints that would bypass the flows above: passwordless sign-in, link-based resets and 2FA management. */
	disabledPaths: [
		'/sign-in/email-otp',
		'/request-password-reset',
		'/reset-password',
		'/two-factor/enable',
		'/two-factor/disable',
		'/two-factor/get-totp-uri',
		'/two-factor/verify-totp',
		'/two-factor/generate-backup-codes',
		'/two-factor/verify-backup-code',
	],
	emailAndPassword: {
		enabled: true,
		requireEmailVerification: true,
		revokeSessionsOnPasswordReset: true,
	},
	emailVerification: {
		autoSignInAfterVerification: true,
		sendOnSignIn: true,
		sendOnSignUp: true,
	},
	hooks: {
		/** Trusted devices would skip the sign-in OTP, so they are rejected. */
		before: createAuthMiddleware(async ctx => {
			if (ctx.path !== '/two-factor/verify-otp') return;
			const body = verifyOtpBodySchema.safeParse(ctx.body);
			if (body.success && body.data.trustDevice) {
				throw new APIError('BAD_REQUEST', { message: 'Trusted devices are not supported.' });
			}
			await Promise.resolve();
		}),
	},
	plugins: [
		emailOTP({
			disableSignUp: true,
			overrideDefaultEmailVerification: true,
			sendVerificationOTP: async ({ email, otp, type }) => {
				await sendOtpEmail(email, otp, type);
			},
		}),
		twoFactor({
			issuer: 'Paperly',
			otpOptions: {
				sendOTP: async ({ user, otp }) => {
					await sendOtpEmail(user.email, otp, 'two-factor');
				},
			},
			totpOptions: { disable: true },
		}),
		nextCookies(),
	],
	secret: env.BETTER_AUTH_SECRET,
	socialProviders: {
		google: {
			clientId: env.GOOGLE_CLIENT_ID,
			clientSecret: env.GOOGLE_CLIENT_SECRET,
		},
	},
});

/** The Better Auth instance type. */
export type Auth = typeof auth;

/** A session together with its user, as returned by `auth.api.getSession`. */
export type Session = typeof auth.$Infer.Session;
