import { z } from 'zod';

/**
 * The public origin of the site, for canonical URLs, the sitemap and social cards. On Vercel it is the production
 * domain (`VERCEL_PROJECT_PRODUCTION_URL`, set by Vercel); elsewhere it falls back to the local dev server.
 */
export const SITE_URL = z
	.string()
	.min(1)
	.transform(host => `https://${host}`)
	.pipe(z.url())
	.catch('http://localhost:3000')
	.parse(process.env.VERCEL_PROJECT_PRODUCTION_URL);
