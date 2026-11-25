/**
 * Environment variables required by Better Auth, validated with Zod at startup.
 *
 * @module
 */

import { z } from 'zod';

const envSchema = z.object({
	/** Secret used to sign cookies and tokens. Generate one with `openssl rand -base64 32`. */
	BETTER_AUTH_SECRET: z.string().min(32, { error: 'BETTER_AUTH_SECRET must be at least 32 characters.' }),
	/** Public base URL of the app, e.g. `http://localhost:3000`. */
	BETTER_AUTH_URL: z.url({ error: 'BETTER_AUTH_URL must be a valid URL.' }),
	/** Google OAuth client id. */
	GOOGLE_CLIENT_ID: z.string().min(1, { error: 'GOOGLE_CLIENT_ID is required.' }),
	/** Google OAuth client secret. */
	GOOGLE_CLIENT_SECRET: z.string().min(1, { error: 'GOOGLE_CLIENT_SECRET is required.' }),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid auth environment:\n${z.prettifyError(parsed.error)}`);

/** The validated auth environment. */
export const env = parsed.data;
