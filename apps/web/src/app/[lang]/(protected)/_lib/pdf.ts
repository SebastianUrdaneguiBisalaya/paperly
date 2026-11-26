'use client';

/** pdf.js, loaded on first use: it needs browser APIs and is large, so it never reaches the server bundle. */
let pdfjs: Promise<typeof import('pdfjs-dist')> | undefined;

/** Loads pdf.js and points it at its worker, bundled from the package. */
export function loadPdfjs(): Promise<typeof import('pdfjs-dist')> {
	pdfjs ??= import('pdfjs-dist').then(module => {
		module.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
		return module;
	});
	return pdfjs;
}
