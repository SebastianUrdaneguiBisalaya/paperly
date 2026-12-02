/**
 * Environment variables required by Better Auth, validated with Zod at startup.
 *
 * @module
 */

import { z } from 'zod';

/** An optional variable: unset or empty is `undefined`. */
const optionalString = z
	.string()
	.optional()
	.transform(value => value?.trim() || undefined);

const envSchema = z.object({
	/** Secret used to sign cookies and tokens. Generate one with `openssl rand -base64 32`. */
	BETTER_AUTH_SECRET: z.string().min(32, { error: 'BETTER_AUTH_SECRET must be at least 32 characters.' }),
	/** Public base URL of the app, e.g. `http://localhost:3000`. */
	BETTER_AUTH_URL: z.url({ error: 'BETTER_AUTH_URL must be a valid URL.' }),
	/** Google OAuth client id; optional, Google sign-in is on only with both Google variables. */
	GOOGLE_CLIENT_ID: optionalString,
	/** Google OAuth client secret; optional, Google sign-in is on only with both Google variables. */
	GOOGLE_CLIENT_SECRET: optionalString,
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid auth environment:\n${z.prettifyError(parsed.error)}`);

/** The validated auth environment. */
export const env = parsed.data;

/** The Google OAuth credentials, or `null` when Google sign-in is off. */
export const googleCredentials = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET } : null;
