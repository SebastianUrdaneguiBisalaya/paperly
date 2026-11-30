import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-url';

/** Crawlers may read the public pages; the app itself and the API are private. */
export default function robots(): MetadataRoute.Robots {
	return {
		rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/home', '/w/', '/onboarding', '/auth/'] },
		sitemap: `${SITE_URL}/sitemap.xml`,
	};
}
