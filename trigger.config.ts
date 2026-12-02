import { defineConfig } from '@trigger.dev/sdk';

export default defineConfig({
	/** Your own Trigger.dev project: its ref is on the project's settings page (`proj_…`). */
	project: process.env.TRIGGER_PROJECT_REF ?? '',
	runtime: 'node-24',
	logLevel: 'log',
	// The max compute seconds a task is allowed to run. If the task run exceeds this duration, it will be stopped.
	// You can override this on an individual task.
	// See https://trigger.dev/docs/runs/max-duration
	maxDuration: 3600,
	retries: {
		enabledInDev: true,
		default: {
			maxAttempts: 3,
			minTimeoutInMs: 1000,
			maxTimeoutInMs: 10000,
			factor: 2,
			randomize: true,
		},
	},
	dirs: ['packages/trigger'],
	build: {
		// Native (canvas), worker-based (pdf.js) and asset-loading (react-pdf: fonts, WASM layout) packages must load from node_modules, not the bundle.
		// React too: the external react-pdf renderer uses the node_modules copy, so a bundled React would be a second
		// instance whose hooks the renderer never sets up ("Invalid hook call" in the PDF blocks).
		external: ['@napi-rs/canvas', 'pdfjs-dist', '@react-pdf/renderer', 'react'],
	},
});
