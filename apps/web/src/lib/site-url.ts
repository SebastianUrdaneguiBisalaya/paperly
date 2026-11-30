import { z } from 'zod';

/**
 * The public origin of the site, for canonical URLs, the sitemap and social cards. It is the app's own base URL
 * (`BETTER_AUTH_URL`); without a valid one it falls back to the local dev server.
 */
export const SITE_URL = z.url().catch('http://localhost:3000').parse(process.env.BETTER_AUTH_URL);
