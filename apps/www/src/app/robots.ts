import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-url';

/** Every page of the public site may be crawled. */
export default function robots(): MetadataRoute.Robots {
	return {
		rules: { userAgent: '*', allow: '/' },
		sitemap: `${SITE_URL}/sitemap.xml`,
	};
}
