import { resolve } from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	/** A self-contained server for the Docker image; tracing starts at the monorepo root so workspace packages are included. */
	output: 'standalone',
	outputFileTracingRoot: resolve(process.cwd(), '../..'),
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
