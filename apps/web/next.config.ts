import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	/** Workspace packages export TypeScript sources. */
	transpilePackages: [
		'@paperly/ai',
		'@paperly/api',
		'@paperly/auth',
		'@paperly/billing',
		'@paperly/blocks',
		'@paperly/chat',
		'@paperly/client',
		'@paperly/database',
		'@paperly/documents',
		'@paperly/i18n',
		'@paperly/mailing',
		'@paperly/profiles',
		'@paperly/rag',
		'@paperly/report-blocks',
		'@paperly/reports',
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
