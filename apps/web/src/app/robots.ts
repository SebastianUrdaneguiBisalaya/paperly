import type { MetadataRoute } from 'next';

/** The app is private: crawlers may not read any page. */
export default function robots(): MetadataRoute.Robots {
	return { rules: { userAgent: '*', disallow: '/' } };
}
