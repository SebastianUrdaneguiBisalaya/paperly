import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

/** The monorepo keeps a single `.env` at its root; load it when running drizzle-kit from this package. */
const rootEnvFile = resolve(process.cwd(), '../../.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

/**
 * Migrations must not go through Neon's pooler (PgBouncer in transaction mode),
 * so drizzle-kit uses the direct connection.
 */
const directUrl = process.env.DATABASE_DIRECT_URL ?? '';

/** `generate` and `check` only read the schema files; every other command connects to the database. */
const connects = !process.argv.some(arg => arg === 'generate' || arg === 'check');
if (connects && !directUrl) {
	throw new Error('DATABASE_DIRECT_URL is required to run drizzle-kit (use the Neon connection string without "-pooler").');
}

export default defineConfig({
	dbCredentials: { url: directUrl },
	dialect: 'postgresql',
	out: './migrations',
	schema: './src/schema/index.ts',
	strict: true,
	verbose: true,
});
