import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: ['@paperly/api', '@paperly/i18n', '@paperly/mailing', '@paperly/ui', '@paperly/waitlist'],
	cacheComponents: true,
	partialPrefetching: true,
	reactCompiler: true,
	turbopack: {
		rules: {
			'*.css': {
				loaders: ['@tailwindcss/turbopack'],
				as: '*.css',
			},
		},
	},
};

export default nextConfig;
