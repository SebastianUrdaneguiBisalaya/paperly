import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: [
		'@paperly/api',
		'@paperly/auth',
		'@paperly/billing',
		'@paperly/blocks',
		'@paperly/database',
		'@paperly/documents',
		'@paperly/mailing',
		'@paperly/storage',
		'@paperly/ui',
		'@paperly/workspaces',
	],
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
