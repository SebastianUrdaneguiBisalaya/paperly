/**
 * Environment variables required by the database client, validated with Zod at startup.
 *
 * @module
 */

import { z } from 'zod';

const envSchema = z.object({
	/** Neon pooled connection string (host contains `-pooler`), used by the app. */
	DATABASE_URL: z.url({ error: 'DATABASE_URL must be a postgres:// connection string.', protocol: /^postgres(ql)?$/ }),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) throw new Error(`Invalid database environment:\n${z.prettifyError(parsed.error)}`);

/** The validated database environment. */
export const env = parsed.data;
