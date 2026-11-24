import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	transpilePackages: ['@paperly/ui'],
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
